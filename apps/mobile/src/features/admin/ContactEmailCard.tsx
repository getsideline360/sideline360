import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useEffect, useState } from "react";
import { isApiError } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { ActionError, retryTransient } from "@/features/common/errors";
import { Button, Card, TextField } from "@/ui";
import { adminApi } from "./adminApi";
import { useAdminQueryFailure } from "./useAdminQueries";

const CAPTION = "Families will see this email during sign-up.";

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
  const [idempotencyKey, setIdempotencyKey] = useState(() => randomUUID());

  useEffect(() => {
    if (query.data) setDraft(query.data.contactEmail ?? "");
  }, [query.data]);

  const save = useMutation({
    mutationFn: (contactEmail: string) =>
      adminApi.setContactEmail(orgId, contactEmail, idempotencyKey),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.orgContactEmail(orgId), saved);
      setDraft(saved.contactEmail ?? "");
      setFieldError(undefined);
      setIdempotencyKey(randomUUID());
      void queryClient.invalidateQueries({ queryKey: queryKeys.orgActivity(orgId) });
    },
    onError: (error) => {
      if (isApiError(error, "validation_failed")) {
        setFieldError("Enter a valid email address.");
      }
    },
  });

  return (
    <Card testID="org-contact-email-card">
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
        onPress={() => save.mutate(draft)}
      />
      <ActionError error={save.error} testID="org-contact-email-error" />
    </Card>
  );
}
