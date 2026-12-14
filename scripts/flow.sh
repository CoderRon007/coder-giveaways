#!/bin/sh
# Interactive flows: spin the wheel, enter a raffle. RAFFLE=CODE WHEEL=CODE scripts/flow.sh
exec > /home/coder/gv-flow.log 2>&1
B=${B:-http://localhost:3003}; D=/home/coder/gv-shots; AB=agent-browser
$AB open $B/
$AB eval "localStorage.setItem('gv.theme','dark')"
TOKEN=$(curl -s -X POST -H 'Content-Type: application/json' -d '{"password":"giveaways"}' $B/api/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
$AB eval "localStorage.setItem('gv.adminToken','$TOKEN')"
$AB set viewport 1440 900
$AB open $B/admin/g/$WHEEL ; sleep 2
$AB find text "Spin the wheel" click; sleep 2.5; $AB screenshot $D/flow-spinning.png; sleep 6; $AB screenshot $D/flow-spun.png
$AB set viewport 390 844
$AB eval "localStorage.setItem('gv.theme','light')"
$AB open $B/g/$RAFFLE ; sleep 2
$AB find label "Name" fill "Ronald Test"
$AB find label "Email" fill "ronald@example.com"
$AB find label "Mobile (optional, for text reminders)" fill "555 867 5309"
$AB find text "Choose my own" click
$AB find label "Your ticket number" fill "777"; sleep 1.5
$AB find text "Text me reminders" click
$AB screenshot --full $D/flow-form.png
$AB find text "Get my ticket" click; sleep 2
$AB screenshot --full $D/flow-confirm.png
$AB close
echo DONE
