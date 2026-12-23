#!/bin/bash
# Prueba de mutación del oráculo 22: se rompe la trazabilidad en una copia y el oráculo debe fallar.
H="$(cd "$(dirname "$0")" && pwd)"; T=/tmp/o22m; ok=0; tot=0
RULES=${RULES_TXT:-$H/reglamento_v1_3.txt}
mk(){ rm -rf $T; mkdir -p $T; cp $H/*.js $H/*.py $H/*.json $H/*.sh $T/ 2>/dev/null; cp $RULES $T/rules_dump.txt; }
run(){ tot=$((tot+1)); mk; eval "$2"; if (cd $T && RULES_TXT=$T/rules_dump.txt python3 oracle22.py >/tmp/o22m.out 2>&1); then echo "SUPERVIVE  $1"; else echo "detectado  $1"; ok=$((ok+1)); fi; }
run "se borra la prueba de los ejemplos impresos (scenarios11.js)" "rm $T/scenarios11.js"
run "se elimina la regla R-TOWER de audit.js" "sed -i 's/R-TOWER/R-XXXXX/g' $T/audit.js"
run "el reglamento gana una frase nueva sin prueba" "printf '\n=====PAGE 8=====\nThe Invader may never shout at the Defender while Hourglasses are being placed on the Hospital.\n' >> $T/rules_dump.txt"
run "se corrompe el registro (evidencia inexistente)" "sed -i 's/S11-DAT-INICIO/S11-NO-EXISTE/' $T/oracle22_registro.json"
echo "mutantes detectados: $ok/$tot"; [ $ok -eq $tot ]
