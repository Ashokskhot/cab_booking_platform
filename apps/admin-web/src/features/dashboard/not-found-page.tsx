import { PageHeading } from '@/components/page-heading';
import { StateMessage } from '@/components/state-message';

export function NotFoundPage() {
  return (
    <div className="min-h-full">
        <PageHeading title="Page not found" description="The requested administration page does not exist." />
        <StateMessage
          title="404"
          description="Use the sidebar navigation to return to an available platform page."
        />
    </div>
  );
}
