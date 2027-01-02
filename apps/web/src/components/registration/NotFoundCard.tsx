import { Icon } from "@/ui/icons";

export function NotFoundCard() {
  return (
    <main className="denied card">
      <span className="deniedicon" aria-hidden="true">
        <Icon name="search" size={20} />
      </span>
      <h1>Registration not found</h1>
      <p>This season is not in this club, or it is no longer available.</p>
    </main>
  );
}
