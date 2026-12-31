import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useStringParam } from "@/features/common/params";
import { GuardianConfirmSheet } from "@/features/guardians/GuardianConfirmSheet";

/**
 * Remove a guardian (US3-1, FR-014, FR-021): a short sheet over the guardians page (119c). The 404 case (our own
 * access is gone) is handled by the query client: Kids, and "You no longer have access to <name>".
 */
export default function RemoveGuardian() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const childId = useStringParam("childId");
  const guardianshipId = useStringParam("guardianshipId");

  const remove = useMutation({
    mutationFn: () => api.removeGuardian(childId, guardianshipId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.child(childId), exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(childId) });
      router.back();
    },
  });

  return (
    <GuardianConfirmSheet
      title="Remove guardian"
      ids="remove"
      heading={(name) => `Remove ${name}?`}
      sentence={(name, child) =>
        `${name} will lose access to ${child.firstName} right away, including on phones where they’re signed in. The other guardians are told.`
      }
      confirmLabel="Remove"
      confirmVariant="danger"
      byCode={{
        not_managing: "Only the managing guardian can remove guardians.",
        not_eligible_target: "This guardian can’t be removed.",
      }}
      pending={remove.isPending}
      error={remove.error}
      onConfirm={() => remove.mutate()}
    />
  );
}
