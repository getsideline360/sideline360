import type { EditConflict } from "@sm/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useEffect, useState } from "react";
import { isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { ActionError, retryTransient } from "@/features/common/errors";
import { ConflictBanner } from "@/features/seasons/ConflictBanner";
import { Button, Card, TextField } from "@/ui";
import { adminApi } from "./adminApi";
import { useAdminQueryFailure } from "./useAdminQueries";

const CAPTION = "Families will see this email during sign-up.";

type Conflict = Pick<EditConflict, "changedBy" | "changedAt">;

/** 185 A5: the club contact email, for a caller who holds staff.manage. */
export function ContactEmailCard({ orgId }: { orgId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.orgContactEmail(orgId),
    queryFn: () => adminApi.contactEmail(orgId),
    retry: retryTransient,
  });
  useAdminQueryFailure(query.error, orgId);
  const [draft, setDraft] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => randomUUID());

  const loadedEmail = query.data?.contactEmail ?? null;

  useEffect(() => {
    if (query.data) setDraft(query.data.contactEmail ?? "");
  }, [query.data]);

  const save = useMutation({
    mutationFn: (contactEmail: string) =>
      adminApi.setContactEmail(orgId, contactEmail, loadedEmail, idempotencyKey),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.orgContactEmail(orgId), saved);
      setDraft(saved.contactEmail ?? "");
      setFieldError(undefined);
      setConflict(null);
      setIdempotencyKey(randomUUID());
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgActivity(orgId) });
    },
    onError: (error) => {
      if (isApiError(error, "edit_conflict")) {
        setConflict({
          changedBy: error.conflict?.changedBy ?? null,
          changedAt: error.conflict?.changedAt ?? new Date().toISOString(),
        });
        void queryClient.invalidateQueries({ queryKey: queryKeys.orgContactEmail(orgId) });
        setFieldError(undefined);
      } else if (isApiError(error, "validation_failed")) {
        setFieldError("Enter a valid email address.");
      }
    },
  });

  const fieldRefusal = isApiError(save.error, "validation_failed");
  const actionError = isApiError(save.error, "edit_conflict") || fieldRefusal ? null : save.error;
  const loading = query.isPending || query.isLoading;

  return (
    <Card testID="org-contact-email-card">
      {conflict ? <ConflictBanner testID="org-contact-email-conflict" conflict={conflict} /> : null}
      <TextField
        label="Contact email"
        value={draft}
        onChangeText={(text) => {
          setDraft(text);
          setFieldError(undefined);
        }}
        error={fieldError}
        hint={CAPTION}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        testID="org-contact-email"
      />
      <Button
        label="Save"
        testID="org-contact-email-save"
        loading={save.isPending}
        disabled={loading}
        onPress={() => save.mutate(draft)}
      />
      <ActionError error={actionError} testID="org-contact-email-action-error" />
    </Card>
  );
}
