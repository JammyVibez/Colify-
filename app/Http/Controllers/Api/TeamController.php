<?php

namespace App\Http\Controllers\Api;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\Team;
use App\Models\TeamInvitation;
use App\Models\User;
use App\Notifications\TransactionalEmails\InvitationLink;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use OpenApi\Attributes as OA;

class TeamController extends Controller
{
    /**
     * Return only the documented account fields. Team admins and owners also get the account security state, as on the members page.
     */
    private function serializeMembers(Team $team)
    {
        $visible = ['id', 'name', 'email', 'email_verified_at', 'created_at', 'updated_at', 'marketing_emails'];
        if (auth()->user()->can('manageMembers', $team)) {
            array_push($visible, 'two_factor_confirmed_at', 'force_password_reset');
        }

        return serializeApiResponse($team->members->map(function (User $member) use ($visible): array {
            $data = $member->setVisible($visible)->toArray();
            $data['role'] = $member->pivot->role ?? null;

            return $data;
        }));
    }

    private function removeSensitiveData($team)
    {
        $team->makeHidden([
            'custom_server_limit',
            'pivot',
        ]);

        return serializeApiResponse($team);
    }

    #[OA\Get(
        summary: 'List',
        description: 'Get all teams.',
        path: '/teams',
        operationId: 'list-teams',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        responses: [
            new OA\Response(
                response: 200,
                description: 'List of teams.',
                content: [
                    new OA\MediaType(
                        mediaType: 'application/json',
                        schema: new OA\Schema(
                            type: 'array',
                            items: new OA\Items(ref: '#/components/schemas/Team')
                        )
                    ),
                ]),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
        ]
    )]
    public function teams(Request $request)
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        $teams = auth()->user()->teams->where('id', $teamId)->values();
        $teams = $teams->map(function ($team) {
            return $this->removeSensitiveData($team);
        });

        return response()->json(
            $teams,
        );
    }

    #[OA\Get(
        summary: 'Get',
        description: 'Get team by TeamId.',
        path: '/teams/{id}',
        operationId: 'get-team-by-id',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        parameters: [
            new OA\Parameter(name: 'id', in: 'path', required: true, description: 'Team ID', schema: new OA\Schema(type: 'integer')),
        ],
        responses: [
            new OA\Response(
                response: 200,
                description: 'List of teams.',
                content: new OA\JsonContent(ref: '#/components/schemas/Team')
            ),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
            new OA\Response(
                response: 404,
                ref: '#/components/responses/404',
            ),
        ]
    )]
    public function team_by_id(Request $request)
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        if ((int) $request->route('id') !== (int) $teamId) {
            return response()->json(['message' => 'Team not found.'], 404);
        }
        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (is_null($team)) {
            return response()->json(['message' => 'Team not found.'], 404);
        }
        $this->authorize('view', $team);
        $team = $this->removeSensitiveData($team);

        return response()->json(
            serializeApiResponse($team),
        );
    }

    #[OA\Get(
        summary: 'Members',
        description: 'Get members by TeamId.',
        path: '/teams/{id}/members',
        operationId: 'get-members-by-team-id',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        parameters: [
            new OA\Parameter(name: 'id', in: 'path', required: true, description: 'Team ID', schema: new OA\Schema(type: 'integer')),
        ],
        responses: [
            new OA\Response(
                response: 200,
                description: 'List of members.',
                content: [
                    new OA\MediaType(
                        mediaType: 'application/json',
                        schema: new OA\Schema(
                            type: 'array',
                            items: new OA\Items(ref: '#/components/schemas/User')
                        )
                    ),
                ]),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
            new OA\Response(
                response: 404,
                ref: '#/components/responses/404',
            ),
        ]
    )]
    public function members_by_id(Request $request)
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        if ((int) $request->route('id') !== (int) $teamId) {
            return response()->json(['message' => 'Team not found.'], 404);
        }
        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (is_null($team)) {
            return response()->json(['message' => 'Team not found.'], 404);
        }
        $this->authorize('view', $team);

        return response()->json($this->serializeMembers($team));
    }

    #[OA\Get(
        summary: 'Authenticated Team',
        description: 'Get the team bound to the API token.',
        path: '/team',
        operationId: 'get-token-team',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        responses: [
            new OA\Response(
                response: 200,
                description: 'Team bound to the API token.',
                content: new OA\JsonContent(ref: '#/components/schemas/Team')),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
        ]
    )]
    public function current_team(Request $request)
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (is_null($team)) {
            return response()->json(['message' => 'Team not found.'], 404);
        }

        return response()->json(
            $this->removeSensitiveData($team),
        );
    }

    #[OA\Patch(
        summary: 'Update authenticated team',
        description: 'Update settings for the team bound to the API token.',
        path: '/team',
        operationId: 'update-token-team',
        security: [['bearerAuth' => []]],
        tags: ['Teams'],
        requestBody: new OA\RequestBody(
            required: true,
            content: new OA\MediaType(
                mediaType: 'application/json',
                schema: new OA\Schema(
                    type: 'object',
                    minProperties: 1,
                    properties: [
                        'is_build_server_fallback_enabled' => [
                            'type' => 'boolean',
                            'description' => 'Whether deployments can fall back to the deployment server when no usable dedicated build server is available.',
                        ],
                        'scan_images_on_new_servers' => [
                            'type' => 'boolean',
                            'description' => 'Whether image scanning is turned on for servers added to the team from now on.',
                        ],
                    ],
                ),
            ),
        ),
        responses: [
            new OA\Response(response: 200, description: 'Updated team.', content: new OA\JsonContent(ref: '#/components/schemas/Team')),
            new OA\Response(response: 401, ref: '#/components/responses/401'),
            new OA\Response(response: 400, ref: '#/components/responses/400'),
            new OA\Response(response: 403, description: 'Forbidden.'),
            new OA\Response(response: 422, ref: '#/components/responses/422'),
        ]
    )]
    public function update_current_team(Request $request): JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (is_null($team)) {
            return response()->json(['message' => 'Team not found.'], 404);
        }

        $this->authorize('update', $team);

        $allowedFields = ['is_build_server_fallback_enabled', 'scan_images_on_new_servers'];
        $validator = customApiValidator($request->all(), [
            'is_build_server_fallback_enabled' => ['required_without:scan_images_on_new_servers', 'boolean'],
            'scan_images_on_new_servers' => ['required_without:is_build_server_fallback_enabled', 'boolean'],
        ]);
        $extraFields = array_diff(array_keys($request->all()), $allowedFields);
        if ($validator->fails() || ! empty($extraFields)) {
            $errors = $validator->errors();
            foreach ($extraFields as $field) {
                $errors->add($field, 'This field is not allowed.');
            }

            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $errors,
            ], 422);
        }

        $team->update($validator->validated());

        return response()->json($this->removeSensitiveData($team));
    }

    #[OA\Get(
        summary: 'Authenticated Team Members',
        description: 'Get members of the team bound to the API token.',
        path: '/team/members',
        operationId: 'get-token-team-members',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        responses: [
            new OA\Response(
                response: 200,
                description: 'Members of the team bound to the API token.',
                content: [
                    new OA\MediaType(
                        mediaType: 'application/json',
                        schema: new OA\Schema(
                            type: 'array',
                            items: new OA\Items(ref: '#/components/schemas/User')
                        )
                    ),
                ]),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
        ]
    )]
    #[OA\Get(
        summary: 'Authenticated Team Members',
        description: 'Deprecated alias of GET /team/members. Get members of the team bound to the API token.',
        path: '/teams/current/members',
        deprecated: true,
        operationId: 'get-current-team-members-deprecated',
        security: [
            ['bearerAuth' => []],
        ],
        tags: ['Teams'],
        responses: [
            new OA\Response(
                response: 200,
                description: 'Members of the team bound to the API token.',
                content: [
                    new OA\MediaType(
                        mediaType: 'application/json',
                        schema: new OA\Schema(
                            type: 'array',
                            items: new OA\Items(ref: '#/components/schemas/User')
                        )
                    ),
                ]),
            new OA\Response(
                response: 401,
                ref: '#/components/responses/401',
            ),
            new OA\Response(
                response: 400,
                ref: '#/components/responses/400',
            ),
        ]
    )]
    public function current_team_members(Request $request)
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }
        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (is_null($team)) {
            return response()->json(['message' => 'Team not found.'], 404);
        }

        return response()->json($this->serializeMembers($team));
    }

    public function addMember(Request $request): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'role' => ['required', 'string', 'in:member,admin'],
        ]);

        $email = strtolower($data['email']);
        $user = User::query()->where('email', $email)->first();
        if (! $user) {
            return response()->json([
                'message' => 'No Space account uses this email yet. Send an invitation instead.',
                'code' => 'user_not_found',
            ], 422);
        }

        if ($team->members()->where('user_id', $user->id)->exists()) {
            return response()->json(['message' => 'This person is already a member of the team.'], 422);
        }

        $team->members()->attach($user->id, ['role' => $data['role']]);
        auditLog('api.team_member.added', [
            'team_id' => $team->id,
            'member_id' => $user->id,
            'role' => $data['role'],
        ]);

        return response()->json([
            'message' => 'Member added.',
            'member' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $data['role'],
            ],
        ], 201);
    }

    public function updateMember(Request $request, int $userId): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $data = $request->validate([
            'role' => ['required', 'string', 'in:member,admin'],
        ]);

        $member = $team->members()->where('user_id', $userId)->first();
        if (! $member) {
            return response()->json(['message' => 'Member not found.'], 404);
        }

        $currentRole = (string) ($member->pivot->role ?? 'member');
        if ($currentRole === Role::OWNER->value) {
            return response()->json(['message' => 'The team owner role cannot be changed here.'], 422);
        }

        $team->members()->updateExistingPivot($member->id, ['role' => $data['role']]);
        auditLog('api.team_member.role_changed', [
            'team_id' => $team->id,
            'member_id' => $member->id,
            'from' => $currentRole,
            'to' => $data['role'],
        ]);

        return response()->json(['message' => 'Member role updated.', 'role' => $data['role']]);
    }

    public function removeMember(Request $request, int $userId): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $member = $team->members()->where('user_id', $userId)->first();
        if (! $member) {
            return response()->json(['message' => 'Member not found.'], 404);
        }

        if ((string) ($member->pivot->role ?? 'member') === Role::OWNER->value) {
            return response()->json(['message' => 'The team owner cannot be removed.'], 422);
        }

        $team->members()->detach($member->id);
        auditLog('api.team_member.removed', [
            'team_id' => $team->id,
            'member_id' => $member->id,
        ]);

        return response()->json(['message' => 'Member removed.']);
    }

    public function invitations(Request $request): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $invitations = TeamInvitation::query()
            ->where('team_id', $team->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (TeamInvitation $invitation): array => [
                'uuid' => $invitation->uuid,
                'email' => $invitation->email,
                'role' => $invitation->role,
                'via' => $invitation->via,
                'link' => $invitation->link,
                'created_at' => $invitation->created_at?->toIso8601String(),
                'expires_at' => $invitation->created_at?->copy()->addDays((int) config('constants.invitation.link.expiration_days', 7))->toIso8601String(),
            ]);

        return response()->json($invitations);
    }

    public function invite(Request $request): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'role' => ['required', 'string', 'in:member,admin'],
        ]);

        $email = strtolower($data['email']);
        $existing = User::query()->where('email', $email)->first();

        if ($existing) {
            if ($team->members()->where('user_id', $existing->id)->exists()) {
                return response()->json(['message' => 'This person is already a member of the team.'], 422);
            }

            $team->members()->attach($existing->id, ['role' => $data['role']]);
            auditLog('api.team_member.added', [
                'team_id' => $team->id,
                'member_id' => $existing->id,
                'role' => $data['role'],
            ]);

            return response()->json([
                'message' => 'Member added.',
                'added' => true,
                'member' => [
                    'id' => $existing->id,
                    'name' => $existing->name,
                    'email' => $existing->email,
                    'role' => $data['role'],
                ],
            ], 201);
        }

        $password = Str::random(64);
        $user = User::create([
            'name' => Str::headline(str($email)->before('@')->replace(['.', '_', '-'], ' ')->toString()),
            'email' => $email,
            'password' => Hash::make($password),
        ]);
        $user->forceFill([
            'force_password_reset' => true,
            'created_by_invitation' => true,
        ])->save();

        $via = is_transactional_emails_enabled() ? 'email' : 'link';
        $invitation = TeamInvitation::create([
            'team_id' => $team->id,
            'uuid' => (string) Str::uuid(),
            'email' => $email,
            'role' => $data['role'],
            'link' => 'pending',
            'via' => $via,
            'access' => null,
        ]);

        $token = Crypt::encryptString($email.'@@@'.$invitation->uuid.'@@@'.$password);
        $link = route('team.invitation.show', ['uuid' => $invitation->uuid, 'token' => $token]);
        $invitation->forceFill(['link' => $link])->save();

        $emailSent = false;
        try {
            $user->notify(new InvitationLink($user, invitation: $invitation));
            $emailSent = $via === 'email';
        } catch (\Throwable) {
            // The link stays usable and is returned to the admin.
        }

        auditLog('api.team_invitation.created', [
            'team_id' => $team->id,
            'invitation_uuid' => $invitation->uuid,
            'invitation_email' => $email,
            'role' => $data['role'],
            'via' => $via,
        ]);

        return response()->json([
            'message' => $emailSent ? 'Invitation sent.' : 'Invitation created. Share the link with your teammate.',
            'added' => false,
            'email_sent' => $emailSent,
            'invitation' => [
                'uuid' => $invitation->uuid,
                'email' => $invitation->email,
                'role' => $invitation->role,
                'via' => $invitation->via,
                'link' => $invitation->link,
                'created_at' => $invitation->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    public function revokeInvitation(Request $request, string $uuid): JsonResponse
    {
        $team = $this->manageableTeam();
        if ($team instanceof JsonResponse) {
            return $team;
        }

        $invitation = TeamInvitation::query()->where('team_id', $team->id)->where('uuid', $uuid)->first();
        if (! $invitation) {
            return response()->json(['message' => 'Invitation not found.'], 404);
        }

        $email = $invitation->email;
        $invitation->delete();
        auditLog('api.team_invitation.revoked', [
            'team_id' => $team->id,
            'invitation_uuid' => $uuid,
            'invitation_email' => $email,
        ]);

        return response()->json(['message' => 'Invitation revoked.']);
    }

    private function manageableTeam(): Team|JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }

        $team = auth()->user()->teams->where('id', $teamId)->first();
        if (! $team) {
            return response()->json(['message' => 'Team not found.'], 404);
        }

        $this->authorize('manageMembers', $team);

        return $team;
    }
}
