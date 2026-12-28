import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { confirmMfa, disableMfa, startMfa } from "@/functions/auth";
import { decodeError } from "@/lib/client-errors";
import { useAdminUser } from "./session";
import { Button, Card, TextInput } from "./ui";

/** Two-step verification for the signed-in user. */
export function MfaCard() {
  const user = useAdminUser();
  const router = useRouter();
  const [setup, setSetup] = useState<{ key: string; qrSvg: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [removing, setRemoving] = useState(false);
  const fail = (e: unknown) => toast.error(decodeError(e).message);
  const start = useMutation({ mutationFn: () => startMfa(), onSuccess: setSetup, onError: fail });
  const confirm = useMutation({
    mutationFn: () => confirmMfa({ data: { code } }),
    onSuccess: (r) => {
      setCodes(r.recoveryCodes);
      setSetup(null);
      setCode("");
    },
    onError: fail,
  });
  const off = useMutation({
    mutationFn: () => disableMfa({ data: { password } }),
    onSuccess: async () => {
      setPassword("");
      setRemoving(false);
      toast.success("Two-step verification is off");
      await router.invalidate();
    },
    onError: fail,
  });
  return (
    <Card title="Two-step verification">
      {codes ? (
        <div className="space-y-4 text-sm">
          <p>
            It's on. Keep these recovery codes somewhere safe. Each one works once if you lose your
            phone, and they won't be shown again.
          </p>
          <ul className="grid grid-cols-2 gap-2 rounded-sm bg-muted p-4 font-mono">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                navigator.clipboard.writeText(codes.join("\n")).then(
                  () => toast.success("Copied"),
                  () => toast.error("Copying is blocked. Please write them down."),
                )
              }
            >
              Copy
            </Button>
            <Button
              onClick={() => {
                setCodes(null);
                void router.invalidate();
              }}
            >
              I've saved them
            </Button>
          </div>
        </div>
      ) : user.mfaEnabled ? (
        <div className="space-y-4 text-sm">
          <p>On. You'll be asked for a code from your authenticator app when you sign in.</p>
          {removing ? (
            <>
              <TextInput
                label="Current password"
                type="password"
                value={password}
                onChange={setPassword}
              />
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  loading={off.isPending}
                  disabled={!password}
                  onClick={() => off.mutate()}
                >
                  Turn off
                </Button>
                <Button variant="ghost" onClick={() => setRemoving(false)}>
                  Cancel
                </Button>
              </div>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setRemoving(true)}>
              Turn off
            </Button>
          )}
        </div>
      ) : setup ? (
        <form
          className="space-y-4 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            confirm.mutate();
          }}
        >
          <p>Scan this with an authenticator app, then enter the six-digit code it shows.</p>
          {/* The SVG is generated on our own server from the setup link. */}
          <div
            role="img"
            aria-label="QR code for your authenticator app"
            className="w-48 bg-white p-2"
            dangerouslySetInnerHTML={{ __html: setup.qrSvg }}
          />
          <p className="text-muted-foreground">
            Can't scan it? Enter this key:{" "}
            <span className="break-all font-mono text-foreground">{setup.key}</span>
          </p>
          <TextInput label="Six-digit code" value={code} onChange={setCode} maxLength={7} />
          <Button type="submit" loading={confirm.isPending} disabled={code.trim().length < 6}>
            Turn on
          </Button>
        </form>
      ) : (
        <div className="space-y-4 text-sm">
          <p>
            Adds a code from your phone to your password, so a stolen password isn't enough to get
            in.
          </p>
          <Button loading={start.isPending} onClick={() => start.mutate()}>
            Set up
          </Button>
        </div>
      )}
    </Card>
  );
}
