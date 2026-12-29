# Sourced by the pull request checks. pr_is_code <path>: true when the path is code, false when it is
# documentation, a spec or agent tooling. One rule for "Brief required" (054) and "Card named" (131).
pr_is_code() {
  case "$1" in
    docs/*|specs/*|.cursor/*|.claude/*|.leanflow/*|.github/*|*.md) return 1 ;;   # EXEMPT
  esac
}
# pr_is_trivial: true when PR_LABELS (separated by commas) holds "trivial".
pr_is_trivial() {
  printf '%s' "${PR_LABELS:-}" | tr '[:upper:]' '[:lower:]' | tr ',' '\n' | sed 's/^[[:space:]]*//; s/[[:space:]]*$//' | grep -x 'trivial' >/dev/null
}
