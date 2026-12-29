"use client";

import { useState } from "react";
import { Drawer } from "@/ui/Drawer";
import { CheckMark, DateTile, Icon } from "@/ui/icons";
import { Modal } from "@/ui/Modal";
import { AdminPageHead, RegistrationPageHead } from "@/ui/PageHead";
import { EmptyState, ErrorState, LoadingState } from "@/ui/States";
import { Stepper, WizardActions } from "@/ui/Stepper";
import { useToast } from "@/ui/Toast";

export function KitClient() {
  const toast = useToast();
  const [drawer, setDrawer] = useState(false);
  const [modal, setModal] = useState(false);
  const [step, setStep] = useState(2);

  return (
    <div className="kit">
      <AdminPageHead kicker="Kit" title="Primitives" sub="Every shared piece in this theme." />
      <RegistrationPageHead kicker="Registration" title="Step header" sub="Props only." />

      <section className="card" style={{ padding: 24 }}>
        <h2 className="section-title">Buttons and fields</h2>
        <div className="kit-row">
          <button type="button" className="btn btn-blue">
            Primary
          </button>
          <button type="button" className="btn btn-ghost">
            Ghost
          </button>
          <button type="button" className="btn btn-navy">
            Navy
          </button>
          <span className="pill">Pill</span>
          <span className="tabular">1,234.50</span>
        </div>
        <p>
          <label htmlFor="kit-input">Sample field</label>
          <input id="kit-input" className="input" defaultValue="" />
        </p>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h2 className="section-title">Icons, check, date</h2>
        <div className="kit-row">
          <Icon name="home" />
          <Icon name="calendar" />
          <CheckMark size="md" />
          <DateTile month="JAN" day="14" />
        </div>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h2 className="section-title">Stepper</h2>
        <Stepper steps={["Programs", "Contacts", "Details"]} step={step} />
        <WizardActions
          back="Back"
          next="Next"
          onBack={() => setStep((n) => Math.max(1, n - 1))}
          onNext={() => setStep((n) => Math.min(3, n + 1))}
        />
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h2 className="section-title">Overlays and messages</h2>
        <div className="kit-row">
          <button type="button" className="btn btn-blue" onClick={() => setDrawer(true)}>
            Open drawer
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setModal(true)}>
            Open modal
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => toast("Saved")}>
            Show toast
          </button>
        </div>
      </section>

      <section className="card">
        <LoadingState />
        <EmptyState title="No rows" detail="Empty state" />
        <ErrorState detail="Could not load." onRetry={() => toast("Retry")} />
      </section>

      <Drawer open={drawer} kicker="Kit" title="Drawer" onClose={() => setDrawer(false)}>
        <p>Drawer body</p>
      </Drawer>
      <Modal open={modal} title="Modal" kicker="Kit" onClose={() => setModal(false)}>
        <p>Modal body</p>
      </Modal>
    </div>
  );
}
