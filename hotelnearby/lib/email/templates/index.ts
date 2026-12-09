import type { EmailTemplateName, EmailTemplateData, RenderedEmail } from '../types';
import { renderNewEnquiry } from './new-enquiry';
import { renderWelcome } from './welcome';
import { renderTrialEnding } from './trial-ending';
import { renderPaymentFailed } from './payment-failed';
import { renderEarlyBirdEnding } from './early-bird-ending';
import { renderListingApproved } from './listing-approved';
import { renderListingRejected } from './listing-rejected';
import { renderSubscriptionActivated } from './subscription-activated';
import { renderSubscriptionCancelled } from './subscription-cancelled';
import { renderEarlyBirdConversion } from './early-bird-conversion';

const renderers: Record<EmailTemplateName, (data: EmailTemplateData) => RenderedEmail> = {
  new_enquiry: renderNewEnquiry,
  welcome: renderWelcome,
  trial_ending: renderTrialEnding,
  payment_failed: renderPaymentFailed,
  early_bird_ending: renderEarlyBirdEnding,
  listing_approved: renderListingApproved,
  listing_rejected: renderListingRejected,
  subscription_activated: renderSubscriptionActivated,
  subscription_cancelled: renderSubscriptionCancelled,
  early_bird_conversion: renderEarlyBirdConversion,
};

export function renderTemplate(template: string, payload: EmailTemplateData): RenderedEmail {
  if (!Object.hasOwn(renderers, template)) throw new Error(`Unsupported email template: ${template}`);
  return renderers[template as EmailTemplateName](payload);
}
