import type { ClubSignedPaper, SignedPaper } from "@sm/contracts";
import type { WaiverKind } from "@sm/domain";
import { type ReactNode, useState } from "react";
import { View } from "react-native";
import { useHomeCardStyles } from "@/features/home/HomeSection";
import { Button, Card, Heading, makeStyles, Text } from "@/ui";
import { PdfViewer } from "./PdfViewer";
import { PAPER, SIGNED } from "./wording";

const useStyles = makeStyles((t) => ({ paper: { padding: t.space.md, gap: t.space.sm } }));

/** A family's paper sits in the new look's white card (119c); the club's page keeps its own. */
function FamilyCard({ children, testID }: { children: ReactNode; testID?: string }) {
  const styles = useStyles();
  const card = useHomeCardStyles();
  return (
    <View testID={testID} style={[card.card, styles.paper]}>
      {children}
    </View>
  );
}

/** The signed record of one sign-up (049, A5): as a guardian reads it, and as the club does (with the signer's email). */
export function SignedPapers({
  papers,
  club,
  open,
}: {
  papers: readonly (SignedPaper | ClubSignedPaper)[];
  club: boolean;
  open: (kind: WaiverKind) => Promise<Uint8Array>;
}) {
  const [viewing, setViewing] = useState<WaiverKind | null>(null);
  const Paper = club ? Card : FamilyCard;
  return (
    <>
      {papers.map((p) => (
        <Paper key={p.kind} testID={`signed-${p.kind}`}>
          <Heading level="heading" caps={!club}>
            {PAPER[p.kind]}
          </Heading>
          <Text tone="muted">{p.fileName}</Text>
          <Text variant="label" testID={`signed-${p.kind}-answer`}>
            {p.answer === "signed" ? SIGNED.signed : club ? SIGNED.saidNo : SIGNED.youSaidNo}
          </Text>
          {p.typedName === null ? null : <Text>{SIGNED.name(p.typedName)}</Text>}
          {p.childTypedName === null ? null : (
            <Text>{SIGNED.childName(p.childName, p.childTypedName)}</Text>
          )}
          {p.childTooYoung ? <Text>{SIGNED.childTooYoung(p.childName)}</Text> : null}
          {p.amountCents === null ? null : (
            <Text>{SIGNED.agreed(p.amountCents, p.wordingVersion)}</Text>
          )}
          {p.openedAt === null ? null : (
            <Text tone="muted" testID={`signed-${p.kind}-opened`}>
              {SIGNED.openedAt(p.openedAt)}
            </Text>
          )}
          <Text tone="muted">{SIGNED.by(p.signerName, p.signedAt)}</Text>
          {"signerEmail" in p && p.signerEmail ? (
            <Text tone="muted" testID={`signed-${p.kind}-email`}>
              {p.signerEmail}
            </Text>
          ) : null}
          {p.answer === "signed" ? (
            <Button
              variant="secondary"
              label={SIGNED.open}
              accessibilityLabel={`${SIGNED.open}, ${PAPER[p.kind]}`}
              testID={`signed-${p.kind}-open`}
              onPress={() => setViewing(p.kind)}
            />
          ) : null}
        </Paper>
      ))}
      {viewing ? (
        <PdfViewer kind={viewing} load={() => open(viewing)} onClose={() => setViewing(null)} />
      ) : null}
    </>
  );
}
