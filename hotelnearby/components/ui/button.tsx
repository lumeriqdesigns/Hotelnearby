import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva('inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lagoon focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-55', {
  variants: {
    variant: {
      primary: 'bg-pine text-white hover:bg-lagoon',
      default: 'bg-pine text-white hover:bg-lagoon',
      secondary: 'border border-pine/15 bg-mist text-pine hover:bg-[#DDEBE5]',
      ghost: 'text-pine hover:bg-mist',
      danger: 'bg-red-600 text-white hover:bg-red-700',
      destructive: 'bg-red-600 text-white hover:bg-red-700',
      outline: 'border border-pine/20 bg-white text-pine hover:bg-mist',
      link: 'text-lagoon underline-offset-4 hover:underline',
    },
    size: { sm: 'h-9 px-3', default: 'h-11 px-5', md: 'h-11 px-5', lg: 'h-12 px-6 text-base', icon: 'h-10 w-10 p-0' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
});

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, loading = false, disabled, children, type = 'button', ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} type={asChild ? undefined : type} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
    {asChild ? children : <>{loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{children}</>}
  </Comp>;
});
Button.displayName = 'Button';
export { Button, buttonVariants };
