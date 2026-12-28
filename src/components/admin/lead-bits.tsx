/** Small pieces shared by the leads list, a lead's page and the message log. */
export const DELIVERY_LABEL: Record<string, string> = {
  pending: "Waiting",
  sent: "Sent",
  dead: "Failed",
  skipped: "Not sent",
};
export const deliveryTone = (s: string) =>
  s === "sent" ? "won" : s === "dead" ? "urgent" : s === "pending" ? "open" : "low";

/** Time left to answer a new lead, or how late the answer is. */
export function ReplyDue({ due }: { due: string }) {
  const min = Math.round((new Date(due).getTime() - Date.now()) / 60_000);
  const abs = Math.abs(min);
  const t =
    abs < 60
      ? `${abs} min`
      : abs < 2880
        ? `${Math.round(abs / 60)} h`
        : `${Math.round(abs / 1440)} days`;
  return (
    <span className={`block ${min < 0 ? "font-medium text-destructive" : "text-foreground"}`}>
      {min < 0 ? `Reply ${t} late` : `Reply within ${t}`}
    </span>
  );
}
