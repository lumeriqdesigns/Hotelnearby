export type EmailTemplateName =
  | 'new_enquiry'
  | 'welcome'
  | 'trial_ending'
  | 'payment_failed'
  | 'early_bird_ending'
  | 'listing_approved'
  | 'listing_rejected'
  | 'subscription_activated'
  | 'subscription_cancelled'
  | 'early_bird_conversion';

export type EmailTemplateData = Record<string, unknown>;

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};
