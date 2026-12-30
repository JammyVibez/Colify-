<?php

namespace App\Console\Commands;

use App\Models\ApplicationPreview;
use Illuminate\Console\Command;

class PruneSpacePreviews extends Command
{
    protected $signature = 'space:previews:prune {--days= : Override SPACE_PREVIEW_TTL_DAYS}';

    protected $description = 'Delete preview deployments older than the configured TTL';

    public function handle(): int
    {
        $days = (int) ($this->option('days') ?: env('SPACE_PREVIEW_TTL_DAYS', 0));
        if ($days <= 0) {
            $this->info('Preview TTL is disabled. Set SPACE_PREVIEW_TTL_DAYS to enable it.');

            return self::SUCCESS;
        }

        $cutoff = now()->subDays($days);
        $count = 0;
        ApplicationPreview::query()
            ->whereHas('application', fn ($query) => $query->whereNotNull('space_owner_id'))
            ->where('created_at', '<', $cutoff)
            ->orderBy('id')
            ->chunkById(25, function ($previews) use (&$count): void {
                foreach ($previews as $preview) {
                    try {
                        $preview->forceDelete();
                        $count++;
                    } catch (\Throwable $e) {
                        $this->warn("Could not delete preview {$preview->uuid}: {$e->getMessage()}");
                    }
                }
            });

        $this->info("Deleted {$count} preview(s) older than {$days} day(s).");

        return self::SUCCESS;
    }
}
