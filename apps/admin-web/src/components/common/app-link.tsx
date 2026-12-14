import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '@/lib/utils';

type AppLinkProps = LinkProps & {
  muted?: boolean;
};

export function AppLink({
  className,
  muted = false,
  ...props
}: AppLinkProps) {
  return (
    <Link
      className={cn(
        'font-medium underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        muted
          ? 'text-muted-foreground hover:text-foreground hover:underline'
          : 'text-primary hover:underline',
        className
      )}
      {...props}
    />
  );
}
