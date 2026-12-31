import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { api } from "@/api/client";
import { queryKeys } from "@/api/keys";
import { useStringParam } from "@/features/common/params";
import { GuardianConfirmSheet } from "@/features/guardians/GuardianConfirmSheet";

/**
 * Hand off the managing role (US3-3, FR-022): a short sheet (119c). `guardianshipId` is the guardian who becomes
 * managing. You stay a guardian with equal access, without the management controls.
 */
export default function HandOff() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const childId = useStringParam("childId");
  const guardianshipId = useStringParam("guardianshipId");

  const handOff = useMutation({
    mutationFn: () => api.handOff(childId, { toGuardianshipId: guardianshipId }),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.child(childId), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.childActivity(childId) });
      router.back();
    },
  });

  return (
    <GuardianConfirmSheet
      title="Hand off managing"
      ids="handoff"
      heading={(name) => `Make ${name} the managing guardian?`}
      sentence={(name, child) =>
        `${name} becomes the managing guardian of ${child.firstName} right away: they can invite and remove guardians. You stay a guardian with the same access, without those controls. Everyone is told.`
      }
      confirmLabel="Hand off"
      confirmVariant="primary"
      byCode={{
        not_managing: "Only the managing guardian can hand off the role.",
        not_eligible_target: "This guardian can’t become the managing guardian.",
      }}
      pending={handOff.isPending}
      error={handOff.error}
      onConfirm={() => handOff.mutate()}
    />
  );
}
