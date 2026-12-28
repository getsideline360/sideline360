#!/usr/bin/env bash
# Cases for scripts/board, run with a pretend `gh` that answers from files and records every change. No network.
set -uo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd); tmp=$(mktemp -d "${TMPDIR:-/tmp}/board.XXXXXX"); trap 'rm -rf "$tmp"' EXIT
fail=0 n=0
cat > "$tmp/gh" <<'G'
#!/usr/bin/env bash
all="$*"
case "$all" in
  *updateProjectV2ItemFieldValue*) for a in "$@"; do case "$a" in i=*) i=${a#i=} ;; o=*) o=${a#o=} ;; esac; done; echo "set $i $o" >> "$T/log"; echo '{}' ;;
  *addProjectV2ItemById*) echo "onboard" >> "$T/log"; echo '{"data":{"addProjectV2ItemById":{"item":{"id":"new"}}}}' ;;
  "api graphql"*) [[ ! -e "$T/deny" ]] || { cat "$T/deny" >&2; exit 1; }
    if [[ -e "$T/late" ]]; then rm "$T/late"; jq '.data.organization.projectV2.items.nodes=[]' "$T/board.json"; else cat "$T/board.json"; fi ;;
  "api user"*) echo me ;;
  "issue edit"*) echo "assign $3" >> "$T/log" ;;
  "pr list"*) cat "$T/prs.json" ;;
  "api repos/"*"/issues --input -") cat > "$T/issue.json"; echo '{"number":50,"id":5000,"node_id":"N"}' ;;
  *sub_issues*) echo "parent $4" >> "$T/log"; echo '{}' ;;
  *) echo "unexpected: $all" >&2; exit 9 ;;
esac
G
chmod +x "$tmp/gh"; export BOARD_WAIT=0 T=$tmp PATH="$tmp:$PATH"
# cards: number|status|who|state|label
jq -n '[
  "1|Up next||OPEN|","2|In progress|me|OPEN|","3|In progress|pat|OPEN|","4|In next build|me|OPEN|","5|Ready to try|me|OPEN|",
  "6|Up next||OPEN|big goal","7|In progress||OPEN|","8|Done|me|OPEN|"] as $c
 | def opt($l): [$l[]|{id:("o-"+.),name:.}];
 {data:{organization:{projectV2:{id:"P",fields:{nodes:[{},
   {id:"F1",name:"Status",options:opt(["Ideas","Up next","In progress","In next build","Ready to try","Done"])},
   {id:"F2",name:"Area",options:opt(["Home"])},{id:"F3",name:"Platform",options:opt(["iOS"])}]},
  items:{pageInfo:{hasNextPage:false,endCursor:null},nodes:([{id:"d",type:"DRAFT_ISSUE",content:{title:"secret plan"}}]+[$c[]|split("|")|
   {id:("i"+.[0]),type:"ISSUE",content:{number:(.[0]|tonumber),title:("Card "+.[0]),state:.[3],url:"u",assignees:{nodes:(if .[2]=="" then [] else [{login:.[2]}] end)},labels:{nodes:(if .[4]=="" then [] else [{name:.[4]}] end)}},
    s:{name:.[1],updatedAt:"2026-01-05T00:00:00Z"},a:{name:"Home"},p:{name:"iOS"}}])}}}}}' > "$tmp/board.json"
echo '[]' > "$tmp/prs.json"
# run <exit> <text the output must hold> <the changes it must make, separated by ;> -- args
run() {
  local want=$1 text=$2 log=$3 out got did; shift 4; : > "$tmp/log"; n=$((n + 1))
  out=$("$root/scripts/board" "$@" 2>&1); got=$?; did=$(paste -sd';' "$tmp/log"); OUT=$out
  [[ $got -eq $want && "$out" == *"$text"* && "$did" == "$log" ]] || { echo "FAIL board $*: exit $got (want $want), did '$did' (want '$log')"; printf '%s\n' "$out" | sed 's/^/    /'; fail=1; }
}
run 0 "#1 Card 1" "" -- list
[[ "$OUT" != *"secret plan"* && "$OUT" == *"1 private"* && "$OUT" != *"Card 6"* ]] || { echo "FAIL list shows a private card or a big goal"; fail=1; }
run 0 "101-short-name" "assign 1;set i1 o-In progress" -- start 1
run 0 "is yours" "assign 2" -- start '#2'
touch "$tmp/late"; run 0 "101-short-name" "assign 1;set i1 o-In progress" -- start 1   # a card GitHub shows late
run 1 "pat already has #3" "" -- start 3
run 1 "big goal" "" -- start 6
run 1 "is in 'Ready to try'" "" -- start 5
run 1 "not on the board" "" -- start 99
run 1 "not a card number" "" -- start x
run 0 "Up next" "set i5 o-Up next" -- move 5 "Up next"
run 1 "Choose one of" "" -- move 5 Later
run 0 "Ready to try: #4" "set i4 o-Ready to try" -- built
run 0 "#50" "onboard;set new o-Up next;set new o-Home;set new o-iOS;parent repos/getsideline360/sideline360/issues/6/sub_issues" -- \
  add 'New "thing"' --area Home --platform iOS --what 'a $(b)' --why c --how d --parent 6
jq -e '.title=="New \"thing\"" and (.body|contains("a $(b)"))' "$tmp/issue.json" >/dev/null || { echo "FAIL add: text changed on the way"; fail=1; }
run 1 "needs --why" "" -- add T --area Home --platform iOS --what a
run 1 "Area has no" "" -- add T --area Nowhere --platform iOS --what a --why b --how c
run 1 "already has that title" "" -- add "card 1" --area Home --platform iOS --what a --why b --how c
run 0 "#7 Card 7: nobody is assigned" "" -- check
[[ "$OUT" == *"#8 Card 8: is in Done but still open"* ]] || { echo "FAIL check misses an open card in Done"; fail=1; }
pr() { jq -n --arg s "$1" --arg at "$2" --arg b "$3" '{number:9,state:$s,mergedAt:$at,body:$b}'; }
pr MERGED 2026-01-06T00:00:00Z $'x\n**Card:** #2' | jq -s . > "$tmp/prs.json"
run 0 "Moved to In next build (its pull request is merged): #2" "set i2 o-In next build" -- check
pr MERGED 2026-01-04T00:00:00Z "Card: #2" | jq -s . > "$tmp/prs.json"      # merged before the card was taken up again
run 0 "" "" -- check
{ pr MERGED 2026-01-06T00:00:00Z "Card: #2"; pr OPEN "" "Card: #2"; } | jq -s . > "$tmp/prs.json"   # a second one is still open
run 0 "" "" -- check
pr MERGED 2026-01-06T00:00:00Z "<!-- Card: #2 --> see #2" | jq -s . > "$tmp/prs.json"
run 0 "" "" -- check
pr OPEN "" "Card: #1" | jq -s . > "$tmp/prs.json"
run 0 "#1 Card 1: has an open pull request" "" -- check
echo "Your token has not been granted the required scopes" > "$tmp/deny"; run 1 "gh auth refresh" "" -- list
echo "Could not resolve to a ProjectV2 with the number 1." > "$tmp/deny"; run 1 "Ask the owner to invite you" "" -- list
rm "$tmp/deny"; run 2 "scripts/board list" "" -- nonsense
[[ $fail -eq 0 ]] && echo "board: all $n cases pass"
exit $fail
