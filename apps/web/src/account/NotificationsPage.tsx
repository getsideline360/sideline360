"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AccountState } from "@/account/ProfilePage";
import {
  filterNotices,
  MARK_ALL_PARTIAL_FAILURE,
  mapAccountFailure,
  markNoticesReadLimited,
  type NoticeRow,
  noticeIcon,
  noticeRows,
  unreadFilterLabel,
} from "@/lib/account";
import { noticeSentence } from "@/lib/notice-sentence";
import { fetchNotice, fetchNotices, markNoticeRead } from "@/lib/portal-api";
import { Icon } from "@/ui/icons";
import { AdminPageHead } from "@/ui/PageHead";
import "@/account/account.css";

export function NotificationsPage({ orgId, orgName }: { orgId: string; orgName: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [pageCursor, setPageCursor] = useState<string | null | undefined>(undefined);
  const [extra, setExtra] = useState<NoticeRow[]>([]);
  const [moreError, setMoreError] = useState(false);
  const [markAllError, setMarkAllError] = useState(false);
  const notices = useQuery({
    queryKey: ["notices", "page"],
    queryFn: () => fetchNotices(),
    retry: false,
  });

  const pinned = useMemo(
    () => noticeRows(notices.data?.pinned ?? [], orgId, noticeSentence),
    [notices.data, orgId],
  );
  const first = useMemo(
    () => noticeRows(notices.data?.items ?? [], orgId, noticeSentence),
    [notices.data, orgId],
  );
  const rows = [...first, ...extra];
  const visiblePinned = filterNotices(pinned, filter);
  const visible = filterNotices(rows, filter);
  const unreadCount = [...pinned, ...rows].filter((item) => item.unread).length;
  const nextCursor = pageCursor === undefined ? (notices.data?.nextCursor ?? null) : pageCursor;
  const unreadComplete = nextCursor === null;

  const refreshNotices = async () => {
    setExtra([]);
    setPageCursor(undefined);
    await queryClient.invalidateQueries({ queryKey: ["notices"] });
  };

  const markAll = useMutation({
    mutationFn: async () => {
      const ids = new Set(
        [...pinned, ...rows].filter((item) => item.unread).map((item) => item.id),
      );
      let cursor = nextCursor;
      while (cursor) {
        const page = await fetchNotices(cursor);
        for (const item of page.items) {
          if (item.readAt === null) ids.add(item.id);
        }
        cursor = page.nextCursor;
      }
      return markNoticesReadLimited([...ids], markNoticeRead);
    },
    onSuccess: async (result) => {
      setMarkAllError(result.failed > 0);
      await refreshNotices();
    },
    onError: async () => {
      setMarkAllError(true);
      await refreshNotices();
    },
  });

  const openNotice = useMutation({
    mutationFn: async (row: NoticeRow) => {
      const item = await fetchNotice(row.id);
      if (item.readAt === null) await markNoticeRead(item.id);
      return noticeRows([item], orgId, noticeSentence)[0] ?? row;
    },
    onSuccess: async (row) => {
      await queryClient.invalidateQueries({ queryKey: ["notices"] });
      if (row.href) router.push(row.href);
    },
  });

  if (notices.isPending) {
    return (
      <AccountState
        title="Notifications"
        kicker={orgName}
        kind="loading"
        label="Loading notifications"
      />
    );
  }
  if (notices.error) {
    if (mapAccountFailure(notices.error) === "denied") {
      return (
        <AccountState
          title="Notifications"
          kicker={orgName}
          kind="error"
          label="You don’t have access to these notifications"
        />
      );
    }
    return (
      <AccountState
        title="Notifications"
        kicker={orgName}
        kind="error"
        label="Couldn’t load notifications"
        onRetry={() => {
          void notices.refetch();
        }}
      />
    );
  }

  const empty = pinned.length === 0 && rows.length === 0;

  return (
    <div className="acct">
      <AdminPageHead
        kicker={orgName}
        title="Notifications"
        sub="Every notice for this account, with the screen it opens."
        actions={
          unreadCount > 0 || nextCursor ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setMarkAllError(false);
                markAll.mutate();
              }}
              disabled={markAll.isPending}
            >
              Mark all read
            </button>
          ) : null
        }
      />
      <div className="acct-toolbar">
        <fieldset className="noticefilters acct-filters">
          <legend className="sr-only">Notification filter</legend>
          <button
            type="button"
            className={filter === "all" ? "on" : ""}
            onClick={() => setFilter("all")}
          >
            All
          </button>
          <button
            type="button"
            className={filter === "unread" ? "on" : ""}
            onClick={() => setFilter("unread")}
          >
            {unreadFilterLabel(unreadCount, unreadComplete)}
          </button>
        </fieldset>
      </div>
      {markAllError ? (
        <p className="acct-error" role="alert">
          {MARK_ALL_PARTIAL_FAILURE}
        </p>
      ) : null}
      {empty ? (
        <div className="card stubcard">
          <div className="portalstate">
            <h2>You’re all caught up</h2>
          </div>
        </div>
      ) : (
        <section className="acct-card acct-notices">
          {visiblePinned.length > 0 ? (
            <>
              <p className="acct-pinlbl">Pinned</p>
              <div className="acct-list">
                {visiblePinned.map((row) => (
                  <NoticeButton key={row.id} row={row} onOpen={() => openNotice.mutate(row)} />
                ))}
              </div>
            </>
          ) : null}
          {visible.length === 0 && visiblePinned.length === 0 ? (
            nextCursor ? (
              <div className="portalstate">
                <h2>No unread notices on the loaded pages</h2>
              </div>
            ) : (
              <div className="portalstate">
                <h2>You’re all caught up</h2>
              </div>
            )
          ) : (
            <div className="acct-list">
              {visible.map((row) => (
                <NoticeButton key={row.id} row={row} onOpen={() => openNotice.mutate(row)} />
              ))}
            </div>
          )}
          {nextCursor ? (
            <div className="acct-more">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setMoreError(false);
                  void fetchNotices(nextCursor)
                    .then((page) => {
                      setExtra((current) => [
                        ...current,
                        ...noticeRows(page.items, orgId, noticeSentence),
                      ]);
                      setPageCursor(page.nextCursor);
                    })
                    .catch(() => {
                      setMoreError(true);
                    });
                }}
              >
                Load more
              </button>
              {moreError ? (
                <p className="acct-error" role="alert">
                  Couldn’t load more notifications. Try again.
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
}

function NoticeButton({ row, onOpen }: { row: NoticeRow; onOpen: () => void }) {
  return (
    <button type="button" className={`acct-row${row.unread ? " unread" : ""}`} onClick={onOpen}>
      <span className="acct-rowicon" aria-hidden="true">
        <Icon name={noticeIcon(row.kind)} size={16} />
      </span>
      <span className="acct-rowcopy">
        <b>{row.sentence}</b>
      </span>
      <span className="acct-when">{row.when}</span>
      {row.unread ? <span className="unreaddot" aria-hidden="true" /> : null}
    </button>
  );
}
