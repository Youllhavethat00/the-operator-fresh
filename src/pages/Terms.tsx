import { LegalLayout, CONTACT_EMAIL } from './LegalLayout';

export default function Terms() {
  return (
    <LegalLayout title="Terms of Use" updated="December 17, 2026">
      <section>
        <p>By using The Operator you agree to these terms. If you don't agree, please don't use the app.</p>
      </section>
      <section>
        <h2>The service</h2>
        <p>The Operator is a planning tool. It's provided as is, and we may change or improve it over time. We work to keep it running and your data safe, but we can't promise it will always be available or free of errors.</p>
      </section>
      <section>
        <h2>AI suggestions</h2>
        <p>The AI features make suggestions based on what you type. They can be wrong. They are not financial, legal, medical or other professional advice, and decisions you make with them are yours.</p>
      </section>
      <section>
        <h2>Your account and content</h2>
        <ul>
          <li>Keep your sign-in details to yourself. You're responsible for activity on your account.</li>
          <li>What you put in your planner is yours. You let us store and process it only to run the app for you.</li>
          <li>Don't use the app to break the law or to try to harm the service or other people.</li>
        </ul>
      </section>
      <section>
        <h2>Paid plans</h2>
        <p>If you subscribe to Pro, you're billed monthly through Stripe at the price shown when you subscribe, until you cancel. You can cancel anytime from your account menu, and you keep Pro until the end of the period you've paid for.</p>
      </section>
      <section>
        <h2>Ending your use</h2>
        <p>You can stop using the app at any time and ask us to delete your account. We may suspend accounts that misuse the service.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
      </section>
    </LegalLayout>
  );
}
