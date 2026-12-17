import { LegalLayout, CONTACT_EMAIL } from './LegalLayout';

export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy" updated="December 17, 2026">
      <section>
        <p>This policy explains what The Operator collects, why, and what you can do about it.</p>
      </section>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Your email address and password, if you make an account. Passwords are stored by our sign-in provider and we never see them.</li>
          <li>What you put in your planner: tasks, plans, goals, notes and your business description.</li>
          <li>How many times a day you use the AI features, so we can apply the daily limit.</li>
          <li>If you subscribe, your plan and billing status. Card details go straight to Stripe and never reach us.</li>
          <li>If you join our email list, your email address.</li>
        </ul>
        <p>If you use the app without an account, your planner stays on your device.</p>
      </section>
      <section>
        <h2>Who handles your data for us</h2>
        <ul>
          <li><strong>Supabase</strong> stores accounts and synced planner data.</li>
          <li><strong>Vercel</strong> hosts the app.</li>
          <li><strong>Anthropic</strong> runs the AI features. When you use Plan My Day or AI Review, the text you type, your planner entries for that period and your business description are sent to Anthropic to write the answer.</li>
          <li><strong>Stripe</strong> handles payments, if you subscribe.</li>
        </ul>
        <p>We don't sell your data or use it for advertising.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <ul>
          <li>You can use the planner without an account.</li>
          <li>You can ask for a copy of your data, or for your account and data to be deleted, by emailing <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</li>
          <li>You can ask to be taken off our email list at the same address.</li>
        </ul>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about privacy: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
      </section>
    </LegalLayout>
  );
}
