import { Icon } from "@/ui/icons";
import { SignInAlertIcon } from "./SignInAlertIcon";

export function SignInBanner({
  tone,
  title,
  detail,
  icon,
}: {
  tone: "danger" | "warning" | "success";
  title: string;
  detail?: string;
  icon?: string;
}) {
  const resolved = icon ?? (tone === "success" ? "check" : tone === "warning" ? "clock" : "alert");
  return (
    <div
      className={`signinbanner ${tone}${detail ? "" : " solo"}`}
      role={tone === "success" ? "status" : "alert"}
    >
      <span className="signinbannericon" aria-hidden="true">
        {resolved === "alert" ? <SignInAlertIcon size={16} /> : <Icon name={resolved} size={16} />}
      </span>
      <div>
        <p className="signinbannertitle">{title}</p>
        {detail ? <p className="signinbannerdetail">{detail}</p> : null}
      </div>
    </div>
  );
}
