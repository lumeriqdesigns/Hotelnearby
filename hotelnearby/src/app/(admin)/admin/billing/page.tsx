import { requirePlatformRoles } from "@/features/auth/authorization";
import { createPromotionPriceAction, retirePromotionPriceAction, updateBillingSettingsAction } from "./actions";
export const metadata = { title: "Billing configuration | Hotelnearby", robots: { index: false, follow: false } };
export default async function BillingConfigurationPage() {
  const { supabase } = await requirePlatformRoles(["administrator"]);
  const { data: settings, error } = await supabase.from("platform_billing_settings").select("grace_period_days,payment_retry_days,tax_rate_basis_points,processing_fee_basis_points,processing_fee_fixed_kobo").eq("id", true).single();
  const { data: promotionPrices } = await supabase.from("promotion_prices").select("id,promotion_type,duration_days,amount_kobo,is_active").order("promotion_type").order("duration_days");
  const [{ data: subscriptions }, { data: payments }, { data: plans }] = await Promise.all([
    supabase.from("subscriptions").select("id,status,organisation_id,plan_id,current_period_end,created_at").order("created_at", { ascending: false }).limit(30),
    supabase.from("subscription_payments").select("id,amount_kobo,status,paystack_reference,created_at,organisation_id").order("created_at", { ascending: false }).limit(30),
    supabase.from("subscription_plans").select("id,name,slug,price_kobo,interval,is_active").order("price_kobo"),
  ]);
  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8"><div><h1 className="text-3xl font-extrabold">Billing configuration</h1><p className="mt-2 text-sm text-muted-foreground">Configure platform billing lifecycle, separately disclosed provider-paid processing fees and tax. Obtain professional advice before setting a tax rate.</p></div>{error || !settings ? <p className="rounded-lg border border-border p-4 text-sm">Billing configuration is unavailable. Apply the approved billing migrations first.</p> : <form action={updateBillingSettingsAction} className="grid gap-4 rounded-xl border border-border bg-surface p-5"><label className="grid gap-1 text-sm font-bold">Grace period (calendar days)<input name="graceDays" type="number" min="0" max="60" defaultValue={settings.grace_period_days} required className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/></label><label className="grid gap-1 text-sm font-bold">Retry day 1<input name="retryDay1" type="number" min="1" max="30" defaultValue={settings.payment_retry_days?.[0] ?? 1} required className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/></label><label className="grid gap-1 text-sm font-bold">Retry day 2<input name="retryDay2" type="number" min="1" max="30" defaultValue={settings.payment_retry_days?.[1] ?? 3} required className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/></label><label className="grid gap-1 text-sm font-bold">Provider-paid processing fee (basis points)<input name="processingFeeBps" type="number" min="0" max="10000" defaultValue={settings.processing_fee_basis_points} required className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/><span className="text-xs font-normal text-muted-foreground">100 basis points = 1%. This is Hotelnearby's configurable checkout fee, not Paystack's own merchant fee.</span></label><label className="grid gap-1 text-sm font-bold">Fixed processing fee (₦)<input name="processingFeeFixed" type="number" min="0" step="0.01" defaultValue={Number(settings.processing_fee_fixed_kobo)/100} required className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/></label><label className="grid gap-1 text-sm font-bold">Tax rate (basis points)<input name="taxRate" type="number" min="0" max="10000" placeholder="Leave blank until professionally reviewed" defaultValue={settings.tax_rate_basis_points ?? ""} className="min-h-10 rounded-md border border-input-border bg-background px-3 font-normal"/><span className="text-xs font-normal text-muted-foreground">Blank means no tax is applied. Do not assume or hardcode a tax rate.</span></label><button className="min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">Save billing settings</button></form>}
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5"><div><h2 className="text-xl font-extrabold">Promotional placement prices</h2><p className="mt-1 text-sm text-muted-foreground">City and category promotions start at ₦5,000. Add configured durations and prices here. Retire an existing price before replacing the same placement/duration.</p></div><form action={createPromotionPriceAction} className="grid gap-3 sm:grid-cols-3"><label className="grid gap-1 text-xs font-bold">Placement<select name="type" className="min-h-10 rounded border border-input-border bg-background px-3 text-sm font-normal"><option value="featured">Featured</option><option value="homepage">Homepage</option><option value="city">City</option><option value="category">Category</option></select></label><label className="grid gap-1 text-xs font-bold">Duration (days)<input name="durationDays" type="number" min="1" max="90" defaultValue="7" required className="min-h-10 rounded border border-input-border bg-background px-3 text-sm font-normal"/></label><label className="grid gap-1 text-xs font-bold">Amount (₦)<input name="amountNaira" type="number" min="3000" step="0.01" required className="min-h-10 rounded border border-input-border bg-background px-3 text-sm font-normal"/></label><button className="min-h-10 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground sm:col-span-3">Add promotion price</button></form><div className="space-y-2">{(promotionPrices ?? []).map((price) => <div key={price.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2 text-sm"><span className="font-bold capitalize">{price.promotion_type} · {price.duration_days} days</span><span>₦{(Number(price.amount_kobo)/100).toLocaleString("en-NG")}</span><span className="text-xs text-muted-foreground">{price.is_active ? "Active" : "Retired"}</span>{price.is_active ? <form action={retirePromotionPriceAction}><input type="hidden" name="priceId" value={price.id}/><button className="text-xs font-bold text-danger-fg underline">Retire price</button></form> : null}</div>)}</div></section>
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-xl font-extrabold">Subscription plans</h2>
      <div className="space-y-2">
        {(plans ?? []).map((plan: any) => (
          <div key={plan.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2 text-sm">
            <span className="font-bold">{plan.name} ({plan.slug})</span>
            <span>₦{(Number(plan.price_kobo)/100).toLocaleString("en-NG")} / {plan.interval}</span>
            <span className="text-xs text-muted-foreground">{plan.is_active ? "Active" : "Inactive"}</span>
          </div>
        ))}
        {!plans?.length ? <p className="text-sm text-muted-foreground">No plans configured.</p> : null}
      </div>
    </section>
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-xl font-extrabold">Recent subscriptions</h2>
      <div className="space-y-2">
        {(subscriptions ?? []).map((sub: any) => (
          <div key={sub.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2 text-sm">
            <span className="font-mono text-xs">{sub.id.slice(0,8)}…</span>
            <span className="font-bold">{sub.status}</span>
            <span className="text-xs text-muted-foreground">Period end {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString("en-NG") : "—"}</span>
          </div>
        ))}
        {!subscriptions?.length ? <p className="text-sm text-muted-foreground">No subscriptions yet.</p> : null}
      </div>
    </section>
    <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <h2 className="text-xl font-extrabold">Recent subscription payments</h2>
      <p className="text-xs text-muted-foreground">Paystack references shown for reconciliation. Refunds are managed under Refund administration.</p>
      <div className="space-y-2">
        {(payments ?? []).map((pay: any) => (
          <div key={pay.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-2 text-sm">
            <span className="font-bold">₦{(Number(pay.amount_kobo)/100).toLocaleString("en-NG")}</span>
            <span>{pay.status}</span>
            <span className="font-mono text-xs">{pay.paystack_reference ?? "—"}</span>
            <span className="text-xs text-muted-foreground">{new Date(pay.created_at).toLocaleString("en-NG")}</span>
          </div>
        ))}
        {!payments?.length ? <p className="text-sm text-muted-foreground">No payments recorded.</p> : null}
      </div>
    </section>
    </main>;
}
