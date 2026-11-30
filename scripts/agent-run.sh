#!/bin/sh
# agent-run.sh — 排程 agent 的「同時只准一支」互斥鎖與時間預算。
#
#   sh scripts/agent-run.sh start <key> [分鐘]
#                                         開工前第一個指令；印 GO 才准繼續
#                                         印 WAIT 或 BUSY 均立即停止（預設 MAXWAIT=0 快速失敗）
#                                         第二個參數是「本輪預算分鐘」（預設 BUDGET）；
#                                         補跑輪要帶 20，令佢最長 20 分鐘就收口，唔阻住下一條排程
#   sh scripts/agent-run.sh left <key>    還剩幾分鐘（每做完一項都要看一次，並刷新鎖心跳）
#   sh scripts/agent-run.sh end <key>     收工最後一個指令；釋放鎖
#
# 為什麼要有鎖：排程是 24/7 輪值（每個鐘頭 :10 一支，五支 cron 錯開鐘點），但某一輪若跑超時，下一支不該疊上去。
# 本機模型一次只載一個，兩支同時跑會互相拖垮或排隊逾時。
#
# 活性規則（鎖檔四行：key、開工 epoch 秒、最後心跳 epoch 秒、本輪預算分鐘）：
#   - 開工未滿「本輪預算」（鎖檔第四行；無則用 BUDGET，預設 45）分鐘：一定視為仍在跑；
#     （排程已改每一小時一支，45 分鐘預留 15 分鐘給下一支開工，不會連環 WAIT）
#   - 滿預算但未滿 HARD 分鐘（預設 90）：最後心跳未滿 HB 分鐘（預設 35）才視為仍在跑；
#   - 滿 HARD 分鐘：一律視為已死，下一支可接手（外部收割程式也會在此時中止該 session）。
# 第四行係「鎖主自己講明嘅預算」：睇門狗與收割程式讀同一行，先至唔會用 45 分鐘去判一輪自稱 20 分鐘嘅補跑。
# 心跳只有鎖主自己跑 left <key> 才會刷新。別人誤跑 left 只會收到 NOT_OWNER，不會延長他人的鎖。
# 鎖檔放在 $HOME，不放 /tmp（沙箱會擋 /tmp）。
LOCK="${HF_AGENT_LOCK:-$HOME/.historyfirst-agent.lock}"
BUDGET="${HF_AGENT_BUDGET_MIN:-45}"
HARD="${HF_AGENT_HARD_MIN:-90}"
HB="${HF_AGENT_HB_MIN:-35}"
WAITSEC="${HF_AGENT_WAIT_SEC:-100}"
MAXWAIT="${HF_AGENT_MAXWAIT_MIN:-0}"
now=$(date +%s)

read_lock() {
  lk_key=$(sed -n 1p "$LOCK" 2>/dev/null)
  lk_at=$(sed -n 2p "$LOCK" 2>/dev/null)
  lk_hb=$(sed -n 3p "$LOCK" 2>/dev/null)
  lk_budget=$(sed -n 4p "$LOCK" 2>/dev/null)
  case "$lk_at" in ''|*[!0-9]*) lk_at=0 ;; esac
  case "$lk_hb" in ''|*[!0-9]*) lk_hb=$lk_at ;; esac
  case "$lk_budget" in ''|*[!0-9]*) lk_budget=$BUDGET ;; esac
  [ "$lk_budget" -gt "$HARD" ] && lk_budget=$HARD
  lk_age=$(( (now - lk_at) / 60 ))
  hb_age=$(( (now - lk_hb) / 60 ))
}

alive() {
  [ "$lk_age" -ge "$HARD" ] && return 1
  [ "$lk_age" -lt "$lk_budget" ] && return 0
  [ "$hb_age" -lt "$HB" ] && return 0
  return 1
}

write_lock() {
  printf '%s\n%s\n%s\n%s\n' "$1" "$2" "$3" "${4:-$BUDGET}" > "$LOCK"
}

case "$1" in
  start)
    key="$2"
    [ -n "${key}" ] || { echo "用法：agent-run.sh start <key> [預算分鐘]"; exit 2; }
    budget="$3"
    case "$budget" in
      ''|*[!0-9]*) budget=$BUDGET ;;
    esac
    [ "$budget" -lt 5 ] && budget=5
    [ "$budget" -gt "$HARD" ] && budget=$HARD
    cli_n=$(pgrep -f 'opencode-cli run' 2>/dev/null | wc -l | tr -d ' ')
    case "$cli_n" in ''|*[!0-9]*) cli_n=0 ;; esac
    if [ "${cli_n}" -gt 1 ]; then
      echo "BUSY：偵測到同時有 ${cli_n} 個 opencode-cli run 程序正在執行。為避免並發拖垮本機模型，本輪立即跳過。"
      exit 3
    fi
    WF="${LOCK}.wait.${key}"
    if [ -s "${LOCK}" ]; then
      read_lock
      if [ "${lk_key}" != "${key}" ] && alive; then
        [ -f "${WF}" ] || printf '%s\n' "$now" > "${WF}"
        w0=$(cat "${WF}" 2>/dev/null); case "$w0" in ''|*[!0-9]*) w0=$now ;; esac
        waited=$(( (now - w0) / 60 ))
        if [ "${waited}" -ge "${MAXWAIT}" ]; then
          rm -f "${WF}"
          echo "BUSY：${lk_key} 仍在執行（佢自報預算 ${lk_budget} 分鐘），已等 ${waited} 分鐘。本輪不做任何事，在報告寫「因 ${lk_key} 仍在執行而跳過」後結束。"
          exit 3
        fi
        i=0
        while [ "$i" -lt "$WAITSEC" ]; do
          sleep 5; i=$((i + 5))
          [ -f "${LOCK}" ] || break
          now=$(date +%s); read_lock
          alive || break
        done
        if [ -f "${LOCK}" ] && [ "${lk_key}" != "${key}" ] && alive; then
          echo "WAIT：${lk_key} 還在跑（開工 ${lk_age} 分鐘前、心跳 ${hb_age} 分鐘前）。你已等 ${waited} 分鐘，最多等 ${MAXWAIT} 分鐘。"
          echo "什麼都不要做，原樣再跑一次：sh scripts/agent-run.sh start ${key}"
          exit 6
        fi
      elif [ "${lk_key}" != "${key}" ]; then
        echo "（接手已死的鎖：${lk_key}，開工 ${lk_age} 分鐘前、最後心跳 ${hb_age} 分鐘前）"
      fi
    fi
    rm -f "${WF}"
    now=$(date +%s)
    write_lock "${key}" "$now" "$now" "$budget" || { echo "寫不進 ${LOCK}"; exit 2; }
    echo "GO：${key} 開工 $(date '+%Y-%m-%d %H:%M')，預算 ${budget} 分鐘，到 $(date -r $((now + budget * 60)) '+%H:%M') 前收工。"
    ;;
  left)
    key="$2"
    [ -n "${key}" ] || { echo "用法：agent-run.sh left <key>（要帶你自己的 key）"; exit 2; }
    [ -f "${LOCK}" ] || { echo "沒有鎖：你還沒跑 start，或鎖已被收走。先跑 sh scripts/agent-run.sh start ${key}"; exit 2; }
    read_lock
    if [ "${lk_key}" != "${key}" ]; then
      echo "NOT_OWNER：鎖屬於 ${lk_key}，你（${key}）沒有鎖。立刻停止所有修改，不要 commit、不要 push，回報一句「未持有鎖」就結束。"
      exit 5
    fi
    write_lock "$lk_key" "$lk_at" "$now" "$lk_budget"
    rest=$(( lk_budget - lk_age ))
    if [ "${lk_age}" -ge $(( HARD - 10 )) ]; then
      echo "STOP：已用 ${lk_age} 分鐘，逼近硬上限 ${HARD} 分鐘（到點會被強制中止）。現在只做：commit 已驗證的成果、end。不要再改任何檔。"
      exit 4
    fi
    if [ "${rest}" -le 0 ]; then
      echo "TIMEUP：已用 ${lk_age} 分鐘（本輪預算 ${lk_budget}）。不要再改任何檔案；直接 commit、push、寫報告、end。"
      exit 4
    fi
    echo "LEFT：還有 ${rest} 分鐘（${lk_key} 已用 ${lk_age} 分鐘）。"
    if [ "${rest}" -le 10 ]; then
      echo "只剩 10 分鐘內：做完手上這一項就收尾，不開新項。"
    fi
    ;;
  end)
    key="$2"
    [ -f "${LOCK}" ] || { echo "（鎖已不在）"; exit 0; }
    read_lock
    if [ "${lk_key}" = "${key}" ]; then
      rm -f "${LOCK}" && echo "DONE：${key} 已釋放鎖，共 ${lk_age} 分鐘。"
    else
      echo "鎖屬於 ${lk_key}，不是 ${key}，不動它。"
    fi
    ;;
  *)
    echo "用法：agent-run.sh start <key> [預算分鐘] | left <key> | end <key>"
    exit 2
    ;;
esac
