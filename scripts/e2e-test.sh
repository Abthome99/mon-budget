#!/usr/bin/env bash
# =====================================================================
# Mon Budget - Suite de tests E2E (API REST, curl)
# Prérequis : API démarrée sur http://localhost:3001 avec une base vide.
# Usage : bash scripts/e2e-test.sh   (depuis la racine du projet)
# =====================================================================
set -u
API=${API_BASE:-http://localhost:3001/api}
JA=/tmp/jA.txt; JB=/tmp/jB.txt
rm -f "$JA" "$JB"
P=0; F=0
chkE() { if echo "$2" | grep -qE "$1"; then echo "[PASS] $3"; P=$((P+1)); else echo "[FAIL] $3 (attendu regex: $1)"; echo "  corps: $(echo "$2" | head -c 200)"; F=$((F+1)); fi; }
chkF() { if echo "$2" | grep -qF "$1"; then echo "[PASS] $3"; P=$((P+1)); else echo "[FAIL] $3 (attendu littéral: $1)"; echo "  corps: $(echo "$2" | head -c 200)"; F=$((F+1)); fi; }
jget() { echo "$1" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d['$2'])" 2>/dev/null; }

TODAY=$(date +%F); PLUS30=$(date -d "+30 days" +%F)

cat > /tmp/releve.csv << 'CSV'
date;libelle;debit;credit
2026-12-01;Salaire;0;2500
2026-12-02;Courses Carrefour;85.50;0
2026-12-03;Abonnement Internet;29.99;0
2026-12-04;Remboursement;0;45
CSV

echo "===== AUTHENTIFICATION ====="
OUT=$(curl -s -w "\n%{http_code}" $API/users/me); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^401$' "$C" "T01 sans session -> 401"

OUT=$(curl -s -c "$JA" -w "\n%{http_code}" -X POST $API/auth/register -H 'Content-Type: application/json' -d '{"firstName":"Alice","lastName":"Martin","email":"alice@test.fr","password":"Budget2026!"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T02 inscription Alice -> 2xx"
chkF '"email":"alice@test.fr"' "$B" "T02b corps contient email"
chkE '^[1-9]' "$(grep -c session $JA 2>/dev/null)" "T02c cookie de session posé à l'inscription (auto-login)"

OUT=$(curl -s -w "\n%{http_code}" -X POST $API/auth/register -H 'Content-Type: application/json' -d '{"firstName":"Alice","lastName":"Martin","email":"alice@test.fr","password":"Budget2026!"}'); C=${OUT##*$'\n'}
chkE '^409$' "$C" "T03 email dupliqué -> 409"

OUT=$(curl -s -w "\n%{http_code}" -X POST $API/auth/register -H 'Content-Type: application/json' -d '{"firstName":"Test","lastName":"Weak","email":"weak@test.fr","password":"az"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^4' "$C" "T04 mot de passe faible -> 4xx"
chkF 'au moins' "$B" "T04b message de politique clair"

OUT=$(curl -s -w "\n%{http_code}" -X POST $API/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@test.fr","password":"MauvaisPass9!"}'); C=${OUT##*$'\n'}
chkE '^4' "$C" "T05 mauvais mot de passe -> 4xx (anti-énumération)"

OUT=$(curl -s -c /tmp/jLogin.txt -w "\n%{http_code}" -X POST $API/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@test.fr","password":"Budget2026!"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^200$' "$C" "T06 connexion correcte -> 200"
chkF '"firstName":"Alice"' "$B" "T06b user retourné"
JA=/tmp/jLogin.txt

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" $API/users/me); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^200$' "$C" "T07 profil GET /users/me -> 200"
chkF '"email":"alice@test.fr"' "$B" "T07b email cohérent"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X PATCH $API/users/me -H 'Content-Type: application/json' -d '{"firstName":"Alice2","timezone":"Europe/Paris"}'); C=${OUT##*$'\n'}
chkE '^200$' "$C" "T08 modification profil -> 200"

echo "===== COMPTES ====="
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/accounts -H 'Content-Type: application/json' -d '{"name":"Compte courant","type":"CURRENT","initialBalance":"1500.00"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T09 création compte courant -> 2xx"
AA=$(jget "$B" id); echo "  ACC_A=$AA"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/accounts -H 'Content-Type: application/json' -d '{"name":"Livret A","type":"SAVINGS","initialBalance":"200.00"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T09b création livret -> 2xx"
AB=$(jget "$B" id); echo "  ACC_B=$AB"

OUT=$(curl -s -b "$JA" $API/accounts); chkF '"Compte courant"' "$OUT" "T10 liste des comptes"
OUT=$(curl -s -b "$JA" $API/accounts/$AA/balance); chkF '"balance":1500' "$OUT" "T11 solde initial 1500"

echo "===== TRANSACTIONS ====="
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/transactions -H 'Content-Type: application/json' -d "{\"type\":\"INCOME\",\"amount\":\"2500.00\",\"accountId\":\"$AA\",\"transactionDate\":\"$TODAY\",\"description\":\"Salaire mensuel\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T12 revenu 2500 -> 2xx"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/transactions -H 'Content-Type: application/json' -d "{\"type\":\"EXPENSE\",\"amount\":\"85.50\",\"accountId\":\"$AA\",\"transactionDate\":\"$TODAY\",\"description\":\"Courses\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T13 dépense 85.50 -> 2xx"

OUT=$(curl -s -b "$JA" $API/accounts/$AA/balance); chkF '"balance":3914.5' "$OUT" "T14 solde = 1500+2500-85.50 = 3914.50 (RG-002/003)"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/transactions -H 'Content-Type: application/json' -d "{\"type\":\"INCOME\",\"amount\":\"-50\",\"accountId\":\"$AA\",\"transactionDate\":\"$TODAY\"}"); C=${OUT##*$'\n'}
chkE '^4' "$C" "T15 montant négatif -> 400 (validation)"

echo "--- transfert RG-004 ---"
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/accounts/transfers -H 'Content-Type: application/json' -d "{\"sourceAccountId\":\"$AA\",\"destinationAccountId\":\"$AB\",\"amount\":\"300.00\",\"transactionDate\":\"$TODAY\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T16 transfert 300 A->B -> 2xx"
OUT=$(curl -s -b "$JA" $API/accounts/$AA/balance); chkF '"balance":3614.5' "$OUT" "T17 solde A = 3914.50-300 = 3614.50 (débit)"
OUT=$(curl -s -b "$JA" $API/accounts/$AB/balance); chkF '"balance":500' "$OUT" "T18 solde B = 500 (crédit)"

echo "--- statuts & filtres ---"
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/transactions -H 'Content-Type: application/json' -d "{\"type\":\"EXPENSE\",\"amount\":\"350.00\",\"accountId\":\"$AA\",\"transactionDate\":\"$TODAY\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T18b dépense sans catégorie -> 2xx"

OUT=$(curl -s -b "$JA" "$API/transactions?startDate=2026-01-01&endDate=2027-01-31&type=INCOME"); chkF '"type":"INCOME"' "$OUT" "T19 filtre type=INCOME"
chkE '"total":[1-9]' "$(echo "$OUT" | grep -o '"total":[0-9]*')" "T19b pagination total présent"

OUT=$(curl -s -b "$JA" "$API/transactions?search=salaire"); chkF 'Salaire' "$OUT" "T20 recherche plein texte"

echo "===== CATÉGORIES & BUDGETS ====="
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/categories -H 'Content-Type: application/json' -d '{"name":"Courses","type":"EXPENSE","color":"#22C55E","icon":"shopping-cart"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
CAT=$(jget "$B" id)
chkE '^2' "$C" "T21 création catégorie -> 2xx"
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/categories -H 'Content-Type: application/json' -d '{"name":"Courses","type":"EXPENSE"}'); C=${OUT##*$'\n'}
chkE '^4' "$C" "T21b doublon même nom+type -> 4xx"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/transactions -H 'Content-Type: application/json' -d "{\"type\":\"EXPENSE\",\"amount\":\"350.00\",\"accountId\":\"$AA\",\"transactionDate\":\"$TODAY\",\"categoryId\":\"$CAT\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T22 dépense catégorisée -> 2xx"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/budgets -H 'Content-Type: application/json' -d "{\"name\":\"Budget Courses\",\"categoryId\":\"$CAT\",\"amount\":\"400.00\",\"startDate\":\"$TODAY\",\"endDate\":\"$PLUS30\"}"); C=${OUT##*$'\n'}
chkE '^2' "$C" "T23 création budget 400 -> 2xx"

sleep 2
OUT=$(curl -s -b "$JA" "$API/notifications?unreadOnly=true"); chkF 'BUDGET_WARNING' "$OUT" "T24 alerte préventive déclenchée (87.5% >= 80%)"

OUT=$(curl -s -b "$JA" $API/budgets/overview); chkF '"consumptionPct":87.5' "$OUT" "T25 consommation budget = 350/400 = 87.5%"
chkF '"remaining":50' "$OUT" "T25b restant = 50"

echo "===== ÉPARGNE ====="
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/savings-goals -H 'Content-Type: application/json' -d '{"name":"Vacances","targetAmount":3000,"targetDate":"2027-08-01"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T26 objectif épargne -> 2xx"
GOAL=$(jget "$B" id)

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/savings-goals/$GOAL/contributions -H 'Content-Type: application/json' -d '{"amount":1200,"contributionDate":"2026-12-05"}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T27 contribution 1200 -> 2xx"
chkF '"progressPct":40' "$B" "T27b progression 1200/3000 = 40%"
OUT=$(curl -s -b "$JA" $API/savings-goals/$GOAL/progress); chkF '"saved":1200' "$OUT" "T28 détail progression"

echo "===== STATISTIQUES & RAPPORTS ====="
# Dépenses validées à ce point : 85.50 (T13) + 350 (T18b, sans catégorie) + 350 (T22, catégorisée) = 785.50
OUT=$(curl -s -b "$JA" "$API/statistics/overview?startDate=2026-01-01"); chkF '"income":2500' "$OUT" "T29 stats revenus = 2500"
chkF '"expenses":785.5' "$OUT" "T29b stats dépenses = 785.50 (transferts EXCLUS - RG-005)"
chkF 'savingsRatePct' "$OUT" "T29c taux d'épargne présent"

OUT=$(curl -s -b "$JA" "$API/statistics/evolution?months=3"); N=$(echo "$OUT" | grep -o '"month"' | wc -l)
chkE '^3$' "$N" "T30 évolution 3 mois"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" "$API/reports/monthly?year=2026&month=12"); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^200$' "$C" "T31 rapport mensuel JSON -> 200"
chkF '"period":"2026-12"' "$B" "T31b période correcte"

curl -s -b "$JA" -D /tmp/pdf_headers.txt -o /tmp/rapport.pdf "$API/reports/monthly/pdf?year=2026&month=12"
chkF 'application/pdf' "$(cat /tmp/pdf_headers.txt)" "T32 export PDF -> content-type application/pdf"
SZ=$(stat -c%s /tmp/rapport.pdf 2>/dev/null || echo 0)
if [ "$SZ" -ge 800 ]; then echo "[PASS] T32b taille PDF valide ($SZ octets)"; P=$((P+1)); else echo "[FAIL] T32b PDF trop petit ($SZ octets)"; F=$((F+1)); fi

curl -s -b "$JA" -D /tmp/csv_headers.txt "$API/transactions/export?limit=100"
chkF 'text/csv' "$(cat /tmp/csv_headers.txt)" "T33 export CSV -> text/csv"
OUT=$(curl -s -b "$JA" "$API/transactions/export?limit=100"); chkF 'Salaire' "$OUT" "T33b données présentes dans le CSV"

echo "===== IMPORT CSV (REC-07 / REC-09) ====="
PRE=$(curl -s -b "$JA" $API/accounts/$AA/balance | python3 -c "import sys,json;print(json.load(sys.stdin)['balance'])")
echo "  Solde pré-import = $PRE"
OUT=$(curl -s -b "$JA" -F "file=@/tmp/releve.csv" -F "accountId=$AA" $API/imports/upload); B="$OUT"
BATCH1=$(jget "$B" batchId); NBROWS=$(echo "$B" | grep -o '"index":' | wc -l)
chkE '^4$' "$NBROWS" "T34 upload CSV -> 4 lignes détectées (détection colonnes auto)"
chkF '"filename":"releve.csv"' "$B" "T34b nom du fichier dans le lot"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/imports/$BATCH1/confirm -H 'Content-Type: application/json' -d '{"selectedIndexes":[0,1,2,3]}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T35 confirmation import -> 2xx"
chkF '"imported":4' "$B" "T35b bilan imported=4 skipped=0 rejected=0"

OUT=$(curl -s -b "$JA" $API/accounts/$AA/balance)
EXP=$(python3 -c "print(round($PRE + 2500 - 85.5 - 29.99 + 45, 2))")
chkF "\"balance\":$EXP" "$OUT" "T36 solde après import = $PRE+2429.51 = $EXP (opérations VALIDATED comptabilisées)"

OUT=$(curl -s -b "$JA" -F "file=@/tmp/releve.csv" -F "accountId=$AA" $API/imports/upload); BATCH2=$(jget "$OUT" batchId)
chkE '^[0-9a-f]{8}' "$(echo "$BATCH2" | head -c 8)" "T37 second upload du MÊME fichier -> nouveau lot"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/imports/$BATCH2/confirm -H 'Content-Type: application/json' -d '{"selectedIndexes":[0,1,2,3]}'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T38 re-import -> 2xx"
chkF '"imported":0' "$B" "T39 REC-09 : doublons détectés, imported=0"
chkF '"skipped":4' "$B" "T39b les 4 opérations déjà présentes sont ignorées (jamais ajoutées 2x)"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/imports/$BATCH1/cancel -H 'Content-Type: application/json'); C=${OUT##*$'\n'}; B=$(echo "$OUT" | sed '$d')
chkE '^2' "$C" "T40 annulation du lot d'import -> 2xx"
chkF '"cancelledTransactions":4' "$B" "T40b 4 transactions supprimées par l'annulation"

POSTCANCEL=$(curl -s -b "$JA" $API/accounts/$AA/balance | python3 -c "import sys,json;print(json.load(sys.stdin)['balance'])")
if [ "$POSTCANCEL" = "$PRE" ]; then echo "[PASS] T41 solde restauré après annulation = $PRE"; P=$((P+1)); else echo "[FAIL] T41 attendu $PRE obtenu $POSTCANCEL"; F=$((F+1)); fi

echo "===== SÉCURITÉ & ISOLATION (REC-12/13) ====="
OUT=$(curl -s -c $JB -w "\n%{http_code}" -X POST $API/auth/register -H 'Content-Type: application/json' -d '{"firstName":"Bob","lastName":"Autre","email":"bob@test.fr","password":"Budget2026!"}'); C=${OUT##*$'\n'}
chkE '^2' "$C" "T42 inscription utilisateur B -> 2xx"
curl -s -c $JB -X POST $API/auth/login -H 'Content-Type: application/json' -d '{"email":"bob@test.fr","password":"Budget2026!"}' > /dev/null

OUT=$(curl -s -b "$JB" -w "\n%{http_code}" $API/accounts/$AA); C=${OUT##*$'\n'}
chkE '^4' "$C" "T43 B accède au compte de A -> 4xx refusé (isolation)"

OUT=$(curl -s -b "$JB" "$API/transactions?accountId=$AA"); chkF '"total":0' "$OUT" "T43b B ne voit AUCUNE transaction de A"

OUT=$(curl -s -b "$JA" -w "\n%{http_code}" -X POST $API/auth/logout); C=${OUT##*$'\n'}
chkE '^2' "$C" "T44 logout -> 2xx"
OUT=$(curl -s -b "$JA" -w "\n%{http_code}" $API/users/me); C=${OUT##*$'\n'}
chkE '^401$' "$C" "T44b session détruite après logout -> 401"

echo ""
echo "=============================================="
echo "RÉSULTAT : $P réussites / $F échecs"
echo "=============================================="
[ "$F" -eq 0 ]
