"use client";

import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/account";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import "@/account/account.css";

export function HelpPage({ orgName, profileName }: { orgName: string; profileName: string }) {
  return (
    <div className="acct">
      <AdminPageHead
        kicker={`Signed in as ${profileName} · Org Admin`}
        title="Help & Support"
        sub={`Help for ${orgName}.`}
      />
      <section className="acct-card">
        <div className="acct-helphead">
          <span className="acct-helpicon" aria-hidden="true">
            <Icon name="info" size={16} />
          </span>
          <div>
            <h2>Common Questions</h2>
            <p>Answers for club admins</p>
          </div>
        </div>
        <div className="acct-helpq">
          <details className="acct-qa" data-help-copy="waiting">
            <summary>
              <span className="acct-qaicon" aria-hidden="true">
                <Icon name="info" size={14} />
              </span>
              <span className="acct-qacopy">
                <b>Waiting on product copy</b>
              </span>
              <Icon name="chevronDown" size={16} />
            </summary>
            <p>Questions and answers will appear here once they are approved.</p>
          </details>
        </div>
        <p className="acct-contact">
          <Icon name="mail" size={14} />
          <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>
        </p>
      </section>
    </div>
  );
}
