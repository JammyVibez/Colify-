import { getProfile } from "@/lib/data";
import { PageHeader } from "@/components/app/page-header";
import { ProfileView } from "@/components/app/profile-view";
import { ErrorNotice } from "@/components/app/error-notice";

export const metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { profile, error } = await getProfile();

  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your activity, streak, XP, and recent deployments."
      />
      {profile ? <ProfileView profile={profile} /> : <ErrorNotice message={error} />}
    </div>
  );
}
