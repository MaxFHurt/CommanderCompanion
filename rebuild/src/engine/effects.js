// Commander Companion V0.7.27 shared Oracle-effect resolver.
// Design rule: an automated effect must mutate authoritative game state or fail loudly.
import { applySolveB204C, compileVolleyB204C } from './cases-b204C.js';   // b204C
import { withOverlay } from './overlay.js';
import { copiedEntry, damageStopped, loyaltyAfterDamage } from './entry.js';
import { dropTextBox } from './text-box.js';   // Deadpool's exchanged text box
import { faceDownDefinition as faceDownDefinitionLazy } from './face-down.js';
import { compileCatalogClause, compileB101Only, compileB110Only, compileLinkedOnly, applyCatalogEffect, prepareBindings, regenerates, compileCatalogSequence, TOKEN_TEXT } from './effects-catalog.js';
import { parseConditionB49, conditionHoldsB49 } from './effects-b49.js';
import { parseConditionB110, conditionHoldsB110 } from './effects-b110.js';
import { parseConditionB112, conditionHoldsB112 } from './effects-b112.js';
import { compileB116B, QUICK_B116B, applyRoleB116B, applyGyReturnB116B, applyGyExileB116B } from './effects-b116B.js';   // b116B
import { parseConditionB113, conditionHoldsB113, setSourceNameB113 } from './effects-b113.js';
import { compileB115A, B115A_RX, prepPowerEachB115A, applyB115A } from './effects-b115A.js';   // b115A
import { compileB117B, QUICK_B117B, applyB117B, compileWholeB117B, compileWholeHandDiffB117B, rewriteTextB117B } from './effects-b117B.js';   // b117B
import { compileB116C, compileWholeB116C, applyB116C, parseConditionB116C, conditionHoldsB116C } from './effects-b116C.js';   // b116C
import { compileB115B, QUICK_B115B, applyB115B, thenBridgeB115B } from './effects-b115B.js';   // b115B
import { compileDieTableB118C, applyDieTableB118C } from './effects-b118C.js';
import { QUICK_B120A, compileB120A, applyB120A } from './effects-b120A.js';   // b120A
import { parseConditionB119B, conditionHoldsB119B, compileMoreB119B, QUICK_B119B, applyB119B } from './effects-b119B.js';   // b119B
import { applyHauntB119C, applySagaFinalB119C } from './effects-b119C.js';   // b119C
import { compileSetVerbB120B, cardFitsDescB120B, compileSeqB120B, compileItDamageB120B, compileB120B, applySacrificeB120B, conditionHoldsB120B, applyLifeHalfStartB120B } from './effects-b120B.js';   // b120B
import { QUICK_B120C, compileB120C } from './effects-b120C.js';   // b120C
import { stripCycleTriggersB121B, compileMoreB121B, applyBounceToughB121B, applyAttachUpToB121B } from './effects-b121B.js';
import { QUICK_B122C, compileB122C } from './effects-b122C.js';   // b122C
import { QUICK_B123C, compileB123C, applyB123C } from './effects-b123C.js';   // b123C
import { QUICK_B124B, compileB124B, applyB124B, compileSeqB124B, guardOnB124B } from './effects-b124B.js';   // b124B
import { applyB125C, QUICK_B125C, compileB125C } from './effects-b125C.js';   // b125C
import { QUICK_B126B, compileB126B, compileThenB126B, amountB126B, applyB126B } from './effects-b126B.js';   // b126B
import { applyB126C, QUICK_B126C, compileB126C, parseConditionB126C, conditionHoldsB126C } from './effects-b126C.js';   // b126C
import { wholeB129B, rewriteB129B, applyB129B, parseConditionB129B, conditionHoldsB129B } from './effects-b129B.js';   // b129B
import { applyB127C, QUICK_B127C, compileB127C, wholeB127C } from './effects-b127C.js';   // b127C
import { applyB128C, compileSeqB128C } from './effects-b128C.js';   // b128C
import { QUICK_B125B, compileB125B, compileSeqB125B, applyB125B, rewriteB125B, isModifiedB125B } from './effects-b125B.js';   // b125B
import { QUICK_B121C, compileB121C, compileWholeB121C } from './effects-b121C.js';   // b121C
import { QUICK_B123B, compileB123B, applyB123B } from './effects-b123B.js';   // b123B
import { compileB122A, condB122A, amountB122A, tokenRiderB122A, applyB122A } from './effects-b122A.js';   // b122A
import { QUICK_B125A, compileB125A, applyB125A, surveilBeforeB125A } from './effects-b125A.js';   // b125A
import { QUICK_B126A, compileB126A, applyB126A } from './effects-b126A.js';   // b126A
import { QUICK_B127A, compileB127A, applyB127A } from './effects-b127A.js';   // b127A
import { QUICK_B128A, compileB128A, compileSeqB128A, rewriteB128A, applyB128A } from './effects-b128A.js';   // b128A
import { compileSeqB127B, amountB127B, applyB127B } from './effects-b127B.js';   // b127B
import { compileSeqB128B, applyB128B } from './effects-b128B.js';   // b128B
import { QUICK_B129A, compileB129A, compileSeqB129A, parseConditionB129A, conditionHoldsB129A, amountB129A, applyB129A } from './effects-b129A.js';   // b129A
import { QUICK_B132A, compileB132A, compileSeqB132A, applyB132A } from './effects-b132A.js';   // b132A
import { QUICK_B133A, compileB133A, compileSeqB133A, applyB133A, conditionHoldsB133A } from './effects-b133A.js';   // b133A
import { QUICK_B131A, compileB131A, compileSeqB131A, parseConditionB131A, conditionHoldsB131A, applyB131A } from './effects-b131A.js';   // b131A
import { QUICK_B131B, compileB131B, compileSeqB131B, applyB131B, amountB131B } from './effects-b131B.js';   // b131B
import { QUICK_B132B, compileB132B, compileSeqB132B, parseConditionB132B, conditionHoldsB132B, amountB132B, applyB132B } from './effects-b132B.js';   // b132B
import { QUICK_B133B, compileB133B, compileSeqB133B, amountB133B, conditionHoldsB133B, applyB133B } from './effects-b133B.js';   // b133B
import { QUICK_B132C, compileB132C, rewriteB132C, wholeB132C, applyB132C } from './effects-b132C.js';   // b132C
import { wholeB134B, applyB134B } from './effects-b134B.js';   // b134B
import { rewriteB137B, wholeB137B, QUICK_B137B, compileB137B, parseConditionB137B, conditionHoldsB137B, applyB137B } from './effects-b137B.js';   // b137B
import { QUICK_B136C, compileB136C, wholeB136C, applyB136C, parseConditionB136C, conditionHoldsB136C } from './effects-b136C.js';   // b136C
import { rewriteB138B, wholeB138B, compileSeqB138B, parseConditionB138B, conditionHoldsB138B, applyB138B, amountB138B } from './effects-b138B.js';   // b138B
import { QUICK_B137C, compileB137C, wholeB137C, applyB137C, conditionHoldsB137C } from './effects-b137C.js';   // b137C
import { wholeB140C, applyB140C } from './effects-b140C.js';   // b140C
import { QUICK_B139C, compileB139C, wholeB139C, applyB139C, conditionHoldsB139C } from './effects-b139C.js';   // b139C
import { QUICK_B138C, compileB138C, wholeB138C, applyB138C, conditionHoldsB138C } from './effects-b138C.js';   // b138C
import { QUICK_B136B, compileB136B, wholeB136B, amountB136B, applyB136B, rewriteB136B } from './effects-b136B.js';   // b136B
import { QUICK_B135C, compileB135C, wholeB135C, applyB135C, rewriteB135C, parseConditionB135C, conditionHoldsB135C } from './effects-b135C.js';   // b135C
import { QUICK_B134C, compileB134C, wholeB134C, rewriteB134C, applyB134C, conditionHoldsB134C } from './effects-b134C.js';   // b134C
import { wholeB136A, applyB136A, conditionHoldsB136A } from './effects-b136A.js';   // b136A
import { wholeB137A, applyB137A, conditionHoldsB137A } from './effects-b137A.js';   // b137A
import { wholeB138A, applyB138A, conditionHoldsB138A } from './effects-b138A.js';   // b138A
import { wholeB139A, applyB139A, conditionHoldsB139A } from './effects-b139A.js';   // b139A
import { wholeB141C, applyB141C, conditionHoldsB141C } from './effects-b141C.js';   // b141C
import { wholeB142B, applyB142B } from './effects-b142B.js';   // b142B
import { wholeB143A, applyB143A } from './effects-b143A.js';   // b143A
import { wholeB144A, applyB144A } from './effects-b144A.js';   // b144A
import { wholeB143B, applyB143B, conditionHoldsB143B } from './effects-b143B.js';   // b143B
import { wholeB144B, applyB144B, condB144B } from './effects-b144B.js';   // b144B
import { wholeB145B, applyB145B, condB145B } from './effects-b145B.js';   // b145B
import { wholeB148C, applyB148C, amountB148C } from './effects-b148C.js';   // b148C
import { wholeB149B, applyB149B, amountB149B, conditionHoldsB149B } from './effects-b149B.js';   // b149B
import { wholeB142C, applyB142C, conditionHoldsB142C } from './effects-b142C.js';   // b142C
import { wholeB143C, applyB143C, conditionHoldsB143C } from './effects-b143C.js';   // b143C
import { wholeB144C, applyB144C } from './effects-b144C.js';   // b144C
import { wholeB145C, applyB145C } from './effects-b145C.js';   // b145C
import { wholeB146C, applyB146C, condB146C } from './effects-b146C.js';   // b146C
import { wholeB147C, applyB147C, conditionHoldsB147C } from './effects-b147C.js';   // b147C
import { wholeB148B, applyB148B } from './effects-b148B.js';   // b148B
import { wholeB149C, applyB149C, conditionHoldsB149C } from './effects-b149C.js';   // b149C
import { wholeB150A, applyB150A } from './effects-b150A.js';   // b150A
import { wholeB150B, applyB150B, copyRidersB150B } from './effects-b150B.js';   // b150B
import { wholeB151B, applyB151B } from './effects-b151B.js';   // b151B
import { wholeB152B, applyB152B } from './effects-b152B.js';   // b152B
import { wholeB150C, applyB150C, amountB150C, conditionHoldsB150C } from './effects-b150C.js';   // b150C
import { wholeB151A, applyB151A, conditionHoldsB151A } from './effects-b151A.js';   // b151A
import { wholeB151C, applyB151C, conditionHoldsB151C } from './effects-b151C.js';   // b151C
import { wholeB152A, applyB152A, amountB152A } from './effects-b152A.js';   // b152A
import { wholeB152C, amountB152C, applyB152C } from './effects-b152C.js';   // b152C
import { wholeB153A, applyB153A, conditionHoldsB153A } from './effects-b153A.js';   // b153A
import { wholeB153B, compileClauseB153B, amountB153B, conditionHoldsB153B, applyB153B } from './effects-b153B.js';   // b153B
import { wholeB153C, applyB153C } from './effects-b153C.js';   // b153C
import { rewriteB154A, wholeB154A, applyB154A } from './effects-b154A.js';   // b154A
import { wholeB154B, applyB154B } from './effects-b154B.js';   // b154B
import { wholeB155B, applyB155B } from './effects-b155B.js';   // b155B
import { wholeB154C, applyB154C, conditionHoldsB154C } from './effects-b154C.js';   // b154C
import { rewriteB155A, wholeB155A, applyB155A, amountB155A, conditionHoldsB155A } from './effects-b155A.js';   // b155A
import { wholeB155C, applyB155C } from './effects-b155C.js';   // b155C
import { wholeB156A, applyB156A, amountB156A, conditionHoldsB156A } from './effects-b156A.js';   // b156A
import { wholeB156B, applyB156B, amountB156B } from './effects-b156B.js';   // b156B
import { wholeB156C, applyB156C } from './effects-b156C.js';   // b156C
import { wholeB157A, applyB157A } from './effects-b157A.js';   // b157A
import { wholeB157B, applyB157B } from './effects-b157B.js';   // b157B
import { wholeB157C, applyB157C } from './effects-b157C.js';   // b157C
import { wholeB158A, applyB158A } from './effects-b158A.js';   // b158A
import { wholeB158B, applyB158B, conditionHoldsB158B } from './effects-b158B.js';   // b158B
import { wholeB158C, applyB158C } from './effects-b158C.js';   // b158C
import { wholeB159A, applyB159A, conditionHoldsB159A } from './effects-b159A.js';   // b159A
import { wholeB160A, applyB160A } from './effects-b160A.js';   // b160A
import { wholeB159B, applyB159B, amountB159B, conditionHoldsB159B } from './effects-b159B.js';   // b159B
import { wholeB159C, applyB159C } from './effects-b159C.js';   // b159C
import { wholeB160B, applyB160B } from './effects-b160B.js';   // b160B
import { wholeB160C, applyB160C } from './effects-b160C.js';   // b160C
import { wholeB161A, applyB161A } from './effects-b161A.js';   // b161A
import { wholeB161B, applyB161B } from './effects-b161B.js';   // b161B
import { wholeB161C, applyB161C } from './effects-b161C.js';   // b161C
import { wholeB162A, applyB162A } from './effects-b162A.js';   // b162A
import { wholeB162B, applyB162B } from './effects-b162B.js';   // b162B
import { wholeB163B, applyB163B, conditionHoldsB163B } from './effects-b163B.js';   // b163B
import { wholeB162C, applyB162C } from './effects-b162C.js';   // b162C
import { wholeB163A, applyB163A } from './effects-b163A.js';   // b163A
import { wholeB164A, applyB164A } from './effects-b164A.js';   // b164A
import { wholeB165A, amountB165A } from './effects-b165A.js';   // b165A
import { wholeB163C, applyB163C, conditionHoldsB163C, filterB163C } from './effects-b163C.js';   // b163C
import { wholeB164B, applyB164B } from './effects-b164B.js';   // b164B
import { wholeB165B, applyB165B } from './effects-b165B.js';   // b165B
import { wholeB166B, applyB166B } from './effects-b166B.js';   // b166B
import { wholeB164C, applyB164C } from './effects-b164C.js';   // b164C
import { wholeB165C } from './effects-b165C.js';   // b165C
import { wholeB167B, applyB167B } from './effects-b167B.js';   // b167B
import { QUICK_B166C, compileB166C, wholeB166C, applyB166C } from './effects-b166C.js';   // b166C
import { wholeB167C, applyB167C } from './effects-b167C.js';   // b167C
import { wholeB168A, applyB168A } from './effects-b168A.js';   // b168A
import { wholeB168C, applyB168C } from './effects-b168C.js';   // b168C
import { wholeB169C, applyB169C } from './effects-b169C.js';   // b169C
import { wholeB170C, applyB170C, filterB170C } from './effects-b170C.js';   // b170C
import { wholeB171C, applyB171C } from './effects-b171C.js';   // b171C
import { wholeB172C } from './effects-b172C.js';   // b172C
import { wholeB173C, applyB173C } from './effects-b173C.js';   // b173C
import { wholeB174C, applyB174C } from './effects-b174C.js';   // b174C
import { wholeB175C, applyB175C } from './effects-b175C.js';   // b175C
import { wholeB176C, applyB176C } from './effects-b176C.js';   // b176C
import { wholeB177C, applyB177C } from './effects-b177C.js';   // b177C
import { wholeB179B, applyB179B, queueRedirectB179B, flushRedirectB179B } from './effects-b179B.js';   // b179B
import { wholeB201B, applyB201B, forgetB201B } from './effects-b201B.js';   // b201B
import { wholeB202B, applyB202B, conditionHoldsB202B } from './effects-b202B.js';   // b202B
import { wholeB178B, applyB178B } from './effects-b178B.js';   // b178B
import { wholeB171B, applyB171B } from './effects-b171B.js';   // b171B
import { wholeB172B, applyB172B, conditionHoldsB172B } from './effects-b172B.js';   // b172B
import { wholeB170A, applyB170A } from './effects-b170A.js';   // b170A
import { wholeB171A, applyB171A } from './effects-b171A.js';   // b171A
import { wholeB172A, applyB172A } from './effects-b172A.js';   // b172A
import { wholeB173B, applyB173B } from './effects-b173B.js';   // b173B
import { wholeB174B, applyB174B } from './effects-b174B.js';   // b174B
import { wholeB173A, applyB173A } from './effects-b173A.js';   // b173A
import { wholeB174A, applyB174A } from './effects-b174A.js';   // b174A
import { wholeB175A, applyB175A } from './effects-b175A.js';   // b175A
import { wholeB175B, applyB175B } from './effects-b175B.js';   // b175B
import { wholeB176A, applyB176A } from './effects-b176A.js';   // b176A
import { wholeB177A, applyB177A } from './effects-b177A.js';   // b177A
import { wholeB178C, applyB178C, conditionHoldsB178C } from './effects-b178C.js';   // b178C
import { wholeB176B, applyB176B, parseConditionB176B, conditionHoldsB176B } from './effects-b176B.js';   // b176B
import { wholeB177B, applyB177B, entryBonusB177B } from './effects-b177B.js';   // b177B
import { wholeB178A, applyB178A } from './effects-b178A.js';   // b178A
import { wholeB180A, compileB180A, applyB180A } from './effects-b180A.js';   // b180A
import { wholeB181A, applyB181A } from './effects-b181A.js';   // b181A
import { wholeB180C, applyB180C } from './effects-b180C.js';   // b180C
import { wholeB182C, applyB182C } from './effects-b182C.js';   // b182C
import { wholeB181C, applyB181C } from './effects-b181C.js';   // b181C
import { wholeB186B, applyB186B } from './effects-b186B.js';   // b186B
import { wholeB187B, applyB187B } from './effects-b187B.js';   // b187B
import { wholeB179A, applyB179A } from './effects-b179A.js';   // b179A
import { wholeB180B, compileMoreB180B, applyB180B } from './effects-b180B.js';   // b180B
import { wholeB181B, applyB181B } from './effects-b181B.js';   // b181B
import { wholeB182A, applyB182A } from './effects-b182A.js';   // b182A
import { wholeB184C, applyB184C } from './effects-b184C.js';   // b184C
import { wholeB185C, compileB185C, applyB185C, parseConditionB185C, conditionHoldsB185C } from './effects-b185C.js';   // b185C
import { wholeB183A, applyB183A } from './effects-b183A.js';   // b183A
import { wholeB183C, applyB183C } from './effects-b183C.js';   // b183C
import { wholeB184A, applyB184A, parseConditionB184A, conditionHoldsB184A } from './effects-b184A.js';   // b184A
import { wholeB185A, applyB185A, entryBonusB185A } from './effects-b185A.js';   // b185A
import { wholeB186A, applyB186A } from './effects-b186A.js';   // b186A
import { wholeB186C, compileB186C, applyB186C, uncounterableB186C } from './effects-b186C.js';   // b186C
import { wholeB187A, applyB187A } from './effects-b187A.js';   // b187A
import { wholeB188A, applyB188A } from './effects-b188A.js';   // b188A
import { wholeB182B, applyB182B } from './effects-b182B.js';   // b182B
import { wholeB183B, applyB183B } from './effects-b183B.js';   // b183B
import { wholeB184B, applyB184B } from './effects-b184B.js';   // b184B
import { wholeB185B, applyB185B } from './effects-b185B.js';   // b185B
import { wholeB187C, applyB187C } from './effects-b187C.js';   // b187C
import { wholeB188B, applyB188B } from './effects-b188B.js';   // b188B
import { wholeB188C, applyB188C } from './effects-b188C.js';   // b188C
import { wholeB189A, applyB189A } from './effects-b189A.js';   // b189A
import { wholeB190A, applyB190A } from './effects-b190A.js';   // b190A
import { wholeB212B, applyB212B } from './effects-b212B.js';   // b212B
import { wholeB213B, applyB213B } from './effects-b213B.js';   // b213B
import { wholeB191A, applyB191A } from './effects-b191A.js';   // b191A
import { wholeB189B, applyB189B, parseConditionB189B, conditionHoldsB189B } from './effects-b189B.js';   // b189B
import { wholeB189C, applyB189C } from './effects-b189C.js';   // b189C
import { wholeB190B, applyB190B, preventedB190B } from './effects-b190B.js';   // b190B
import { wholeB190C, applyB190C } from './effects-b190C.js';   // b190C
import { wholeB191B, applyB191B, parseConditionB191B, conditionHoldsB191B } from './effects-b191B.js';   // b191B
import { wholeB191C, applyB191C } from './effects-b191C.js';   // b191C
import { wholeB192A, applyB192A, preventedB192A } from './effects-b192A.js';   // b192A
import { wholeB192B, applyB192B } from './effects-b192B.js';   // b192B
import { wholeB193B, applyB193B } from './effects-b193B.js';   // b193B
import { wholeB192C, applyB192C } from './effects-b192C.js';   // b192C
import { wholeB193A, applyB193A } from './effects-b193A.js';   // b193A
import { wholeB194A, applyB194A, stripCastLineB194A } from './effects-b194A.js';   // b194A
import { wholeB195A, applyB195A } from './effects-b195A.js';   // b195A
import { wholeB196A, applyB196A } from './effects-b196A.js';   // b196A
import { wholeB193C, applyB193C } from './effects-b193C.js';   // b193C
import { wholeB194B, applyB194B } from './effects-b194B.js';   // b194B
import { wholeB194C, applyB194C } from './effects-b194C.js';   // b194C
import { wholeB195B, applyB195B, stripCastLineB195B } from './effects-b195B.js';   // b195B
import { wholeB196B, applyB196B } from './effects-b196B.js';   // b196B
import { wholeB195C, applyB195C } from './effects-b195C.js';   // b195C
import { wholeB196C, applyB196C } from './effects-b196C.js';   // b196C
import { wholeB197A, applyB197A, gimliIndestructibleB197A } from './effects-b197A.js';   // b197A
import { wholeB197B, applyB197B } from './effects-b197B.js';   // b197B
import { wholeB198A, applyB198A, noteDeathB198A, cannotSuspectB198A } from './effects-b198A.js';   // b198A
import { wholeB198B, applyB198B, spellBounceB198B } from './effects-b198B.js';   // b198B
import { wholeB199A, applyB199A } from './effects-b199A.js';   // b199A
import { wholeB202A, applyB202A, conditionHoldsB202A } from './effects-b202A.js';   // b202A
import { wholeB197C, applyB197C } from './effects-b197C.js';   // b197C
import { wholeB199B, applyB199B } from './effects-b199B.js';   // b199B
import { wholeB179C, applyB179C, conditionHoldsB179C } from './effects-b179C.js';   // b179C
import { wholeB168B, conditionHoldsB168B, amountB168B } from './effects-b168B.js';   // b168B
import { wholeB169A, conditionHoldsB169A, applyB169A } from './effects-b169A.js';   // b169A
import { wholeB169B, amountB169B } from './effects-b169B.js';   // b169B
import { wholeB170B, applyB170B } from './effects-b170B.js';   // b170B
import { wholeB166A, applyB166A } from './effects-b166A.js';   // b166A
import { wholeB167A, applyB167A } from './effects-b167A.js';   // b167A
import { CREATURE_TYPES as CT_B56R } from '../data/creature-types.js';   // batch 56 review
const CREATURE_TYPE_SET = new Set(CT_B56R.map(x => x.toLowerCase()));
import { wholeB140A, applyB140A } from './effects-b140A.js';   // b140A
import { wholeB141A, applyB141A } from './effects-b141A.js';   // b141A
import { wholeB142A, applyB142A, rewriteB142A, parseConditionB142A, conditionHoldsB142A, amountB142A } from './effects-b142A.js';   // b142A
import { wholeB139B, applyB139B } from './effects-b139B.js';   // b139B
import { wholeB140B, applyB140B, conditionHoldsB140B } from './effects-b140B.js';   // b140B
import { wholeB141B, applyB141B } from './effects-b141B.js';   // b141B
import { QUICK_B135A, compileB135A, wholeB135A, applyB135A, amountB135A, conditionHoldsB135A } from './effects-b135A.js';   // b135A
import { QUICK_B135B, compileB135B, wholeB135B, applyB135B, conditionHoldsB135B } from './effects-b135B.js';   // b135B
import { QUICK_B134A, compileB134A, wholeB134A, applyB134A, amountB134A, conditionHoldsB134A } from './effects-b134A.js';   // b134A
import { QUICK_B147B, compileB147B, wholeB147B, applyB147B } from './effects-b147B.js';   // b147B
import { QUICK_B148A, compileB148A, wholeB148A, applyB148A } from './effects-b148A.js';   // b148A
import { QUICK_B149A, compileB149A, wholeB149A, applyB149A, takeDrawReplaceB149A } from './effects-b149A.js';   // b149A
import { QUICK_B146B, compileB146B, wholeB146B, applyB146B } from './effects-b146B.js';   // b146B
import { QUICK_B145A, compileB145A, applyB145A, compileSeqB145A, conditionHoldsB145A } from './effects-b145A.js';   // b145A
import { stripGraveyardReturnB146A, QUICK_B146A, compileB146A, applyB146A, compileSeqB146A } from './effects-b146A.js';   // b146A
import { QUICK_B147A, compileB147A, applyB147A, compileSeqB147A } from './effects-b147A.js';   // b147A
import { QUICK_B133C, compileB133C, wholeB133C, applyB133C, exceptHitB133C, conditionHoldsB133C } from './effects-b133C.js';   // b133C
import { QUICK_B131C, compileB131C, rewriteB131C, wholeB131C, parseConditionB131C, conditionHoldsB131C, applyB131C } from './effects-b131C.js';   // b131C
import { QUICK_B130C, compileB130C, compileSeqB130C, applyB130C, amountB130C } from './effects-b130C.js';   // b130C
import { QUICK_B129C, compileB129C, compileSeqB129C, applyB129C, parseConditionB129C, conditionHoldsB129C } from './effects-b129C.js';   // b129C
import { rewriteB130A, QUICK_B130A, compileB130A, compileSeqB130A, parseConditionB130A, conditionHoldsB130A, applyB130A, amountB130A } from './effects-b130A.js';   // b130A
import { QUICK_B124A, compileB124A, compileSeqB124A, applyB124A, amountB124A } from './effects-b124A.js';   // b124A
import { QUICK_B123A, compileB123A, compileSeqB123A, applyB123A } from './effects-b123A.js';   // b123A
import { QUICK_B130B, compileB130B, QUICK_NUM_B130B, compileNumB130B, parseConditionB130B, conditionHoldsB130B } from './effects-b130B.js';   // b130B
import { compileB198C, applyTaxB198C, treasureCountB198C } from './effects-b198C.js';   // b198C
import { wholeB199C, applyB199C } from './effects-b199C.js';   // b199C
import { wholeB207C, applyB207C } from './effects-b207C.js';   // b207C
import { wholeB208B, applyB208B } from './effects-b208B.js';   // b208B
import { wholeB200A, applyB200A, conditionHoldsB200A } from './effects-b200A.js';   // b200A
import { wholeB200B, applyB200B } from './effects-b200B.js';   // b200B
import { wholeB200C, applyB200C } from './effects-b200C.js';   // b200C
import { wholeB201A, applyB201A } from './effects-b201A.js';   // b201A
import { wholeB202C, applyB202C } from './effects-b202C.js';   // b202C
import { wholeB203A, applyB203A } from './effects-b203A.js';   // b203A
import { wholeB203B, applyB203B, emblemIndestructibleB203B } from './effects-b203B.js';   // b203B
import { wholeB203C, applyB203C } from './effects-b203C.js';   // b203C
import { wholeB204A, applyB204A } from './effects-b204A.js';   // b204A
import { wholeB204B, applyB204B, uncounterableB204B } from './effects-b204B.js';   // b204B
import { wholeB205A, applyB205A } from './effects-b205A.js';   // b205A
import { wholeB205B, wholeThoseB205B, applyB205B } from './effects-b205B.js';   // b205B
import { wholeB206A, applyB206A } from './effects-b206A.js';   // b206A
import { wholeB206B, applyB206B } from './effects-b206B.js';   // b206B
import { wholeB206C, applyB206C } from './effects-b206C.js';   // b206C
import { wholeB207A, applyB207A, zoneChangeB207A, preventedB207A } from './effects-b207A.js';   // b207A
import { queueTriggers as queueB207A } from './triggers.js';   // b207A
import { wholeB207B, applyB207B } from './effects-b207B.js';   // b207B
import { wholeB208A, applyB208A } from './effects-b208A.js';   // b208A
import { wholeB209A, applyB209A, replaceDiscardB209A } from './effects-b209A.js';   // b209A
import { wholeB209B, applyB209B } from './effects-b209B.js';   // b209B
import { wholeB209C, applyB209C } from './effects-b209C.js';   // b209C
import { wholeB210A, applyB210A, doomedB210A } from './effects-b210A.js';   // b210A
import { wholeB211C, applyB211C, preventedB211C } from './effects-b211C.js';   // b211C
import { wholeB212C, applyB212C } from './effects-b212C.js';   // b212C
import { wholeB213A, compileB213A, applyB213A } from './effects-b213A.js';   // b213A
import { wholeB213C, applyB213C } from './effects-b213C.js';   // b213C
import { wholeB214A, applyB214A } from './effects-b214A.js';   // b214A
import { wholeB214B, applyB214B } from './effects-b214B.js';   // b214B
import { wholeB214C, applyB214C, conditionHoldsB214C } from './effects-b214C.js';   // b214C
import { wholeB215A, applyB215A } from './effects-b215A.js';   // b215A
import { wholeB215B, applyB215B } from './effects-b215B.js';   // b215B
import { wholeB216B, applyB216B, aloneB216B } from './effects-b216B.js';   // b216B
import { wholeB215C, compileMoreB215C, applyB215C, conditionHoldsB215C, equipmentOnB215C, poisonGainB215C } from './effects-b215C.js';   // b215C
import { wholeB216C, applyB216C } from './effects-b216C.js';   // b216C
import { wholeB217A, applyB217A } from './effects-b217A.js';   // b217A
import { wholeB217B, applyB217B } from './effects-b217B.js';   // b217B
import { wholeB217C, applyB217C } from './effects-b217C.js';   // b217C
import { wholeB210B, applyB210B, noteDamageB210B, preventedB210B, tickB210B } from './effects-b210B.js';   // b210B
import { lateSacrificeB211A } from './effects-b211A.js';   // b115X: b211A
import { wholeB211B, applyB211B } from './effects-b211B.js';   // b211B
import { parseConditionB114, conditionHoldsB114, parseCountB114, countLogB114, prevAmountB114, VERB_EFFECTS_B114, excessB114, countOtherB114, compilePermitB114, applyPermitB114, compileExileUntilB114, applyExileUntilB114, compileRestBottomB114, applyRestBottomB114, compileMiscB114, applySelfBottomB114, compileMoreB114, applyMoveCounterB114, applyReturnAttachedB114, blockersOfB114, applyRandomReturnB114, applyGyMoveB114, attackedByB114 } from './effects-b114.js';
import { compileB119A, compileCtxB119A, applyOppExileHandB119A, applyNextLessB119A, applyHandBottomB119A } from './effects-b119A.js';   // b119A: batch 9 wordings
import { QUICK_B118A, compileB118A, compilePriorB118A, applyB118A } from './effects-b118A.js';   // b118A
import { QUICK_B118B, compileB118B, compilePriorB118B, compileMayElseB118B, applyB118B, amountB118B } from './effects-b118B.js';   // b118B
import { QUICK_B121A, compileB121A, compilePriorB121A, applyB121A } from './effects-b121A.js';   // b121A
import { QUICK_B122B, compileB122B, applyB122B } from './effects-b122B.js';   // b122B
import { QUICK_B117A, compileB117A, compileSeqB117A, compilePriorB117A, mvB117A, statB117A, condB117A, applyB117A } from './effects-b117A.js';   // b117A
import { QUICK_B116A, compileB116A, attackedByB116A, applyDoublePtB116A, stackObjectTargetingB116A, lifeGainedB116A, stripGraveyardTriggerB116A, commanderCastsB116A } from './effects-b116A.js';   // b116A
import { tokenCount, counterCount, lifeGainAmount, damageAmount, graveyardDestination, playersCantDraw } from './replacements.js';
import { parseSubject, subjectMatches } from './trigger-subject.js';
import { effectivePower, effectiveToughness, lifeFixed, cardHasKeyword } from './combat.js';
import { parseCountB101, parseAmountB101, evalAmountB101, bindAmountPlayerB101, amountNeedsPlayerB101, bindTargetControllerB101 } from './amounts-b101.js';
import { shieldFitsB111, evalAmountB111 } from './effects-b111.js';

// Regular expressions built from a card's name are made once and kept (building them is the slow part of compiling).
const RX_CACHE = new Map();
function rx(source, flags = '') {
  const key = `${flags}/${source}`;
  let r = RX_CACHE.get(key);
  if (!r) { if (RX_CACHE.size > 20000) RX_CACHE.clear(); r = new RegExp(source, flags); RX_CACHE.set(key, r); }
  r.lastIndex = 0;
  return r;
}

const WORD_NUMBERS = Object.freeze({
  zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20
});
const PLAYER_ZONES = ['remainingLibrary', 'hand', 'battlefield', 'graveyard', 'exile', 'tokens', 'attachments', 'commandZone'];
const COLOR_NAMES = Object.freeze({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G', colorless: 'C' });
/** The colours named in a token's description ("1/1 red Goblin", "white and blue Bird"); none for colorless. */

/** "colorless Borg artifact" → { subtype: 'Borg', typeLine: 'Token Artifact Creature — Borg' } (the creature types after the colours, the card types before "creature"). */
function tokenKind(typeWords) {
  const words = String(typeWords || '').trim().split(/\s+/).map(w => w.replace(/,$/, '')).filter(w => w && !/^(?:white|blue|black|red|green|colorless|and|legendary|snow)$/i.test(w));   // batch 26 review: "red, green, and white" (Hazezon, Sand Scout)
  const cardTypes = words.filter(w => /^(?:artifact|enchantment|land)$/i.test(w)).map(w => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const subs = words.filter(w => !/^(?:artifact|enchantment|land|creature)$/i.test(w));
  const subtype = subs[subs.length - 1] || 'Creature';
  // batch 8 review: "Forest Dryad land creature token" (Awaken the Woods, Verdant Kraken): a land creature, and a basic land type gives its mana ability.
  const BASIC = { Plains: 'W', Island: 'U', Swamp: 'B', Mountain: 'R', Forest: 'G' };
  const landText = cardTypes.includes('Land') ? subs.filter(w => BASIC[w]).map(w => `{T}: Add {${BASIC[w]}}.`).join('\n') : '';
  return { subtype, landText, typeLine: `Token ${cardTypes.length ? `${cardTypes.join(' ')} ` : ''}Creature${subs.length ? ` — ${subs.join(' ')}` : ''}` };
}
/** batch 27 review: copy riders "except it has haste", "except the token isn't legendary", "except it's an artifact in addition to its other types". */
export function copyExceptB137(text) {
  const out = {};
  for (const part of String(text || '').trim().replace(/\.$/, '').split(/,? and (?=(?:it|the token|its?)\b)/i)) {
    const p = part.trim();
    if (/^(?:it|the token) has haste$/i.test(p)) out.haste = true;
    else if (/^(?:it|the token) (?:isn'?t|is not) legendary$/i.test(p)) out.nonlegendary = true;
    else if (/^(?:it'?s|the token is) an artifact in addition to its other types$/i.test(p)) out.artifact = true;
    else if (/^(?:it'?s|the token is) legendary$/i.test(p)) out.legendary = true;   // b180A: Adagia
    else return null;
  }
  return Object.keys(out).length ? out : null;
}
export function tokenColors(words) {
  const W = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
  return [...new Set((String(words || '').toLowerCase().match(/\b(?:white|blue|black|red|green)\b/g) || []).map(w => W[w]))];
}
export function numberFromText(value) {
  const s = String(value ?? '').trim().toLowerCase();
  return /^\d+$/.test(s) ? Number(s) : (WORD_NUMBERS[s] ?? null);
}
function cleanOracle(s = '') { let out = String(s || '').replace(/\r/g, '').replace(/[’‘]/g, "'").replace(/[–—]/g, '—').replace(/\u2212/g, '-'); for (let i = 0; i < 4; i++)
  out = out.replace(/\([^()]*\)/g, ' '); return out.replace(/\s+/g, ' ').trim(); }
function zoneArray(deck, zone) {
  if (zone === 'library' || zone === 'remainingLibrary')
    return deck?.remainingLibrary;
  if (zone === 'command' || zone === 'commandZone')
    return deck?.commandZone;
  return deck?.[zone];
}
export function locateCardInGame(game, id) {
  for (const player of game.players || []) {
    for (const zone of PLAYER_ZONES) {
      const array = player.deck?.[zone] || [];
      const index = array.findIndex(c => c.instanceId === id);
      if (index >= 0)
        return { player, zone, array, index, card: array[index] };
    }
  }
  const stack = (game.stack || []).find(x => x?.card?.instanceId === id);
  if (stack)
    return { player: game.players.find(p => p.playerId === stack.controllerId) || null, zone: 'stack', array: game.stack, index: game.stack.indexOf(stack), card: stack.card, stackObject: stack };
  return null;
}
/** What a copy of this permanent copies: not its exchanged text box (707.2, layer 3 is after copying). */
export function copyableDef(game, card) { return definitionFor(game, card?.textBox || card?.entry ? { ...card, textBox: null, entry: copiedEntry(card.entry) } : card); }
export function definitionFor(game, card) { return withOverlay(card, plainDefinitionFor(game, card)); }
/** Rebuild a mutated pile's stored definition (the top card's characteristics, every card's abilities). */
export function refreshMutated(game, card) { const d = mutatedDefinition(game, card); if (d) card.mutatedDef = d; else delete card.mutatedDef; }
/** A mutated creature: the top card's characteristics, with the abilities of every card in the pile (725.2). */
function mutatedDefinition(game, card) {
  if (!card?.mutatedWith?.length) return null;
  const order = card.mutateOrder || [card.instanceId];
  const cards = order.map(id => id === card.instanceId ? card : card.mutatedWith.find(c => c.instanceId === id)).filter(Boolean);
  const defs = cards.map(c => plainDefinitionFor(game, { ...c, mutatedWith: null, mutatedDef: null }));
  const top = defs[0];
  if (!top) return null;
  return { ...top, definitionId: card.definitionId, oracleText: defs.map(d => String(d?.oracleText || '').split('\n').filter(l => !/^Mutate\b/i.test(l.trim())).join('\n')).filter(Boolean).join('\n') };
}
function plainDefinitionFor(game, card) { if (!card)
  return null; const base = game.cardDefinitions?.[card.definitionId] || null, i = Number.isInteger(card?.activeFaceIndex) ? card.activeFaceIndex : null, face = i === null ? null : base?.cardFaces?.[i]; return face ? { ...base, ...face, definitionId: base.definitionId, colorIdentity: base.colorIdentity, cardFaces: base.cardFaces, set: base.set, collectorNumber: base.collectorNumber, printing: base.printing, legalities: base.legalities, hydrationStatus: base.hydrationStatus } : base; }
function ownerFor(game, card, fallback) { return game.players.find(p => p.playerId === card?.ownerId) || fallback || null; }
function currentController(game, card, fallback) { return game.players.find(p => p.playerId === card?.controllerId) || fallback || ownerFor(game, card, fallback); }
function emit(bindings, event) { try {
  bindings?.onEvent?.(event);
}
catch (e) {
  console.error('Effect event bridge failed', e);
} }
function sourceColors(game, bindings) {
  const hit = bindings?.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
  return hit ? (definitionFor(game, hit.card)?.colors || []) : [];
}
function cardName(game, card) { return definitionFor(game, card)?.name || 'Card'; }
function isCreature(def) { return /\bCreature\b/i.test(def?.typeLine || ''); }
function isPermanent(def) { return !/\b(?:Instant|Sorcery)\b/i.test(def?.typeLine || ''); }
function hasKeyword(card, def, name) {
  const k = String(name || '').toLowerCase();
  if ((def?.keywords || []).some(x => String(x).toLowerCase() === k))
    return true;
  if (rx(`\\b${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(String(def?.oracleText || '')))
    return true;
  return (card?.temporaryEffects || []).some(e => e?.kind === 'keyword' && e.enabled !== false && String(e.keyword || '').toLowerCase() === k);
}
export function isIndestructible(card, def, game = null) {   // b126B: the latest "loses indestructible until end of turn" (Exterminatus, Spectacular Pileup) wins over the printed keyword
  const last = [...(card?.temporaryEffects || [])].reverse().find(e => e?.kind === 'keyword' && String(e.keyword || '').toLowerCase() === 'indestructible');
  if (last && last.enabled === false) return false;
  if (game && def?.name === 'Gimli, Mournful Avenger') return !!last || gimliIndestructibleB197A(game, card, def);   // b197A: its "as long as" line is no printed keyword
  // Batch 87 review: the word "indestructible" anywhere in the text made the card itself indestructible (Winota, Selfless Spirit-style
  // "creatures you control gain indestructible", Bronzehide Lion's activated grant, conditional "as long as" lines always on). Use the
  // same careful reading as combat (cardHasKeyword: printed keyword, own static lines, conditions, grants, temporary effects).
  return cardHasKeyword(card, def, 'indestructible', game) || emblemIndestructibleB203B(game, card, def);   // b203B: Elspeth's emblem
}
/** A card changing zones becomes a new object: it stops being face down and forgets how it was cast. */
export function clearCastState(card, to) {
  if (!card || to === 'battlefield' || to === 'stack')
    return;
  if (card.realDefinitionId) {
    card.definitionId = card.realDefinitionId;
    delete card.realDefinitionId;
    delete card.faceDownKind;
  }
  if (card.treasureManaB206B) (game.treasureGoneB206B = game.treasureGoneB206B || {})[card.instanceId] = { turn: game.turnNumber, n: card.treasureManaB206B };   // b206B: Marut left before its trigger resolved
  for (const key of ['castMode', 'kicked', 'kickCount', 'kickedWith' /* b191B */, 'castFlags', 'wasCast', 'offspring', 'squadCount', 'bargained', 'disturbed', 'prototype', 'bestowed', 'colorsSpent', 'colorCounts', 'extraEtbB205B' /* b205B */, 'enteredFrom', 'castFromZone', 'summonedB195B' /* b195B */, 'gateB203C' /* b203C */, 'treasureManaB206B' /* b206B */])
    delete card[key];
  delete card.playPermission;
  if (to !== 'exile') {
    delete card.onAdventure;
    delete card.foretold;
    delete card.foretoldTurn;
    delete card.foretellCost;   // b155A
  }
  delete card.hiddenExile;
}
function resetOnZoneChange(card) {
  forgetB201B(card);   // b201B: the old object's paralysis
  dropTextBox(card);   // Deadpool's exchange ends for this permanent
  delete card.temporaryGrants;   // granted abilities end; grantedText stays for last-known information (dies triggers)
  delete card.exhaustedB128;   // batch 18 review: a new object may use its exhaust abilities again
  delete card.escapeB215A; delete card.chosenModesB215A;   // b215A: Confession Dial, Three Bowls (a new object)
  delete card.solved;   // b204C: a new object is an unsolved Case
  delete card.resolvedB197A;   // b197A: Gimli counts its ability's resolutions per object
  delete card.renowned; delete card.echoDone; delete card.tributePaid; delete card.copyOf; delete card.copyDef; delete card.copyUntilTurn; delete card.gySeen;   // a new object
  card.tapped = false;
  card.damageMarked = 0;
  card.deathtouchDamage = false;
  card.counters = {};
  card.attachments = [];
  card.temporaryEffects = [];
  delete card.attacking;
  delete card.blocking;
  delete card.unlockedFaces;   // Room doors lock again
  delete card.prepared; delete card.prepInit;   // a new object is not prepared (prepare.js)
  delete card.linkedExile; delete card.untilLeavesExile; delete card.untilLeavesExileHand; delete card.untilLeavesGyB176B; delete card.leaveDestroyB177C; delete card.exiledBy; delete card.harmonizeB206A /* b206A */;   // 400.7: a new object remembers nothing it exiled
}
/** The object whose effect is resolving right now: cards it moves into exile are "exiled with" it (607.2). */
let EXILER = null, CUR = null;
/** Cards still exiled with this object (607.2a): remembered by the exiler, and each must still be the same object in exile. */
export function exiledWith(game, sourceId) {
  const src = locateCardInGame(game, sourceId)?.card;
  return (src?.linkedExile || []).map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'exile' && h.card.exiledBy === sourceId).map(h => h.card);
}
function rememberExiled(game, card, to, from) {
  if (from === 'exile') return;
  if (CUR) (CUR.lastExiled = CUR.lastExiled || []).push(card.instanceId);
  if (!EXILER || EXILER === card.instanceId) return;
  const src = locateCardInGame(game, EXILER)?.card;
  if (!src) return;
  card.exiledBy = EXILER;
  const keep = (src.linkedExile || []).filter(id => locateCardInGame(game, id)?.card?.exiledBy === EXILER && locateCardInGame(game, id)?.zone === 'exile');
  src.linkedExile = [...keep, card.instanceId];
}
/** Who controls each Aura attached to this permanent right now ("for each Aura you controlled that was attached to it", Hateful Eidolon). */
export function auraControllersOn(game, id) {
  return (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.attachedTo === id && /\bAura\b/.test(definitionFor(game, c)?.typeLine || '')).map(c => c.controllerId || p.playerId));
}
export function moveCard(game, id, to, { controllerId = null, position = 'bottom', tapped = false, preserveCounters = false, onEvent = null, moveReason = null } = {}) {
  const hit = locateCardInGame(game, id);
  if (!hit || hit.zone === 'stack')
    throw new Error('Effect target is no longer in a movable tracked zone.');
  if (to === 'graveyard')
    to = graveyardDestination(game, hit.card);
  // Unearth: "If it would leave the battlefield, exile it instead of putting it anywhere else."
  if (hit.zone === 'battlefield' && to !== 'battlefield' && (hit.card.temporaryEffects || []).some(e => e?.kind === 'exile-if-leaves')) to = 'exile';
  if (to === 'battlefield' && hit.zone !== 'battlefield' && (game.players || []).some(q => q.playerId === (controllerId || hit.card.ownerId) && q.landsEnterTappedTurnB181B === game.turnNumber) && /\bLand\b/.test(definitionFor(game, hit.card)?.typeLine || '')) tapped = true;   // b181B: Nahiri's Lithoforming
  const from = hit.zone;
  if (from === 'graveyard' && hit.player?.playerId) game.leftGraveyard = { ...(game.leftGraveyard || {}), [hit.player.playerId]: game.turnNumber };   // Gau: "a card left your graveyard this turn"
  const fromController = hit.card.controllerId || hit.player?.playerId;
  const wasTapped = !!hit.card.tapped;
  const [card] = hit.array.splice(hit.index, 1);
  if (from === 'battlefield') card.lkiBlightB211C = card.counters?.blight || 0;   // b211C: Rottenmouth Viper's count after it left
  if (from === 'battlefield' && card.castX !== undefined) delete card.castX;
  if (from === 'battlefield' && card.mirageB189C) delete card.mirageB189C;   // b189C
  if (from === 'battlefield') delete card.textB209A;   // b209A
  if (from === 'battlefield') { delete card.b190Bhit; delete card.b190Bleash; }   // b190B
  if (from === 'battlefield' && card.castModeB143C !== undefined) delete card.castModeB143C;   // b143C: so is how it was cast
  // b130C: the X it was cast with is forgotten when it leaves
  if (from === 'battlefield' && card.convokedB158C !== undefined) delete card.convokedB158C;   // b158C
  if (from === 'battlefield' && card.manaSpentCount !== undefined) delete card.manaSpentCount;   // b131A: so is the mana spent to cast it
  const definition = definitionFor(game, card);
  const owner = ownerFor(game, card, hit.player);
  if (!owner)
    throw new Error('Card owner is unavailable.');
  if (from === 'battlefield') card.lastControllerB185A = card.controllerId;   // b185A: Expedited Inheritance "its controller" after it died
  noteDeathB198A(game, hit, definition, from, to);   // b198A: Intermediate Chirography
  // Last-known information for "dies" abilities (undying, persist, blitz).
  const last = { aloneB216B: from === 'battlefield' && aloneB216B(game, card.instanceId) /* b216B: Thijarian Witness */, equipB215C: from === 'battlefield' ? equipmentOnB215C(game, card.instanceId) : [] /* b215C: Rhuk */, afterlifeB213A: (card.temporaryEffects || []).filter(e => e?.kind === 'b213A-afterlife').map(e => e.n) /* b213A: Afterlife Insurance */, attachedTo: card.attachedTo || null /* b184A: Reality Acid */, grantedReturnB205A: (card.temporaryEffects || []).filter(e => e?.kind === 'keyword' && e.enabled !== false && /^(?:persist|undying)$/i.test(String(e.keyword || ''))).map(e => String(e.keyword).toLowerCase()) /* b205A: Rhys */, textBox: card.textBox, b160BReturn: card.b160BReturn /* b160B: Tatsumasa */, linkedExile: card.linkedExile, untilLeavesExile: card.untilLeavesExile, b195CExileTokens: card.b195CExileTokens /* b195C */, untilLeavesExileHand: card.untilLeavesExileHand, untilLeavesGyB176B: card.untilLeavesGyB176B, leaveDestroyB177C: card.leaveDestroyB177C /* b177C: War Barge */, counters: { ...(card.counters || {}) }, castMode: card.castMode || null, damage: Number(card.damageMarked || 0), attacking: from === 'battlefield' && (game.combatState?.attackers || []).some(x => x.instanceId === card.instanceId) /* b151A: "draw a card if it was attacking" */, auraControllers: auraControllersOn(game, id), subtypesB184C: (card.temporaryEffects || []).flatMap(e => (e?.kind === 'animate' && e.subtypes) || []) /* b184C: Fang */, blockingB184C: from === 'battlefield' && Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(x => x.blockerId === card.instanceId)) /* b184C: Guildsworn Prowler */, ...(from === 'battlefield' && /\bCreature\b/.test(definition?.typeLine || '') ? { power: effectivePower(card, definition, game), toughness: effectiveToughness(card, definition, game) /* b123B: Dinosaur Egg "discover X, where X is its toughness" */ } : {}) /* b122C: Captain Marvel: "gain life equal to its power" */ };
  // "Sacrifice this land. If you do, return each card exiled with it": the rest of the resolution reads what it held (last-known information).
  if (CUR && CUR.sourceId === id && last.linkedExile?.length) CUR.eventLinked = [...new Set([...(CUR.eventLinked || []), ...last.linkedExile])];
  if (from === 'battlefield' && last.power !== undefined) card.lkiPowerB197A = last.power;   // b197A: the power it last had
  if (!preserveCounters)
    resetOnZoneChange(card);
    if (to === 'battlefield') delete card.attackedB202B;   // b202B: a new object has attacked nobody
  if (from === 'battlefield') delete card.decayedB213C;   // b213C: decayed from Ghouls' Night Out ends when it leaves
  if (card.pendingVoid) { delete card.pendingVoid; if (to === 'exile') card.counters = { ...(card.counters || {}), void: 1 }; }
  // A mutated pile leaves together: each merged card goes to the same kind of zone (its owner's).
  if (from === 'battlefield' && to !== 'battlefield' && card.mutatedWith?.length) {
    for (const m of card.mutatedWith) { const o = game.players.find(p => p.playerId === m.ownerId) || owner; m.zone = to; m.controllerId = o.playerId; const z = zoneArray(o.deck, to); if (z && !m.token) z.push(m); onEvent?.({ type: 'zone-change', sourceId: m.instanceId, definitionId: m.definitionId, from: 'battlefield', to, controllerId: fromController, ownerId: m.ownerId }); }
    delete card.mutatedWith; delete card.mutateOrder; delete card.mutatedDef;
  }
  clearCastState(card, to);
  zoneChangeB207A(game, card, to);   // b207A
  card.zone = to;
  if (card.fromBattlefieldTurn !== undefined) delete card.fromBattlefieldTurn;
  if (from === 'battlefield' && to === 'graveyard') game.gravestormB157C = { turn: game.turnNumber, n: (game.gravestormB157C?.turn === game.turnNumber ? game.gravestormB157C.n : 0) + 1 };   // b157C: Gravestorm counts every permanent (tokens too) put into a graveyard this turn
  if (from === 'battlefield' && to === 'graveyard' && !card.token) card.fromBattlefieldTurn = game.turnNumber;   // Gerrard, Weatherlight Hero: "put there from the battlefield this turn"
  if (to === 'graveyard') card.gyTurnB185A = game.turnNumber;   // b185A: Myojin of Grim Betrayal
  if (to === 'exile') rememberExiled(game, card, to, from);
  if (to === 'battlefield') {
    card.controllerId = controllerId || owner.playerId;
    card.enteredTurn = game.turnNumber;
    card.enteredFrom = from;
    card.controlSinceTurn = game.turnNumber;
    card.tapped = !!tapped;
    entryBonusB177B(game, card, definition);   // b177B: Venser, Visionary Traveler "enters with two additional +1/+1 counters"
    entryBonusB185A(game, card);   // b185A: Gluttonous Hellkite
    // batch 104 review: a planeswalker that enters other than by being cast (a flip-walker returning transformed, Jace,
    // Vryn's Prodigy; a reanimated one) had no loyalty counters and died at once. It enters with its printed loyalty.
    { const d = definitionFor(game, card); if (/\bPlaneswalker\b/.test(d?.typeLine || '') && card.counters?.loyalty === undefined && d?.loyalty != null && /^\d+$/.test(String(d.loyalty))) card.counters = { ...(card.counters || {}), loyalty: Number(d.loyalty) }; }
  }
  else {
    card.controllerId = owner.playerId;
  }
  // Tokens can enter non-battlefield zones momentarily by rules, then cease to exist.
  if (moveReason === 'sacrifice' && from === 'battlefield')
    onEvent?.({ type: 'sacrificed', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '', token: !!card.token });
  if (card.token && to !== 'battlefield') {
    onEvent?.({ type: 'zone-change', sourceId: card.instanceId, definitionId: card.definitionId, from, to, controllerId: fromController, ownerId: card.ownerId, token: true, typeLine: definition?.typeLine || '' /* b117C: Soulherder */ });
    if (from === 'battlefield' && to === 'graveyard' && isCreature(definition))
      onEvent?.({ type: 'dies', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '', token: true, last });
    if (from === 'battlefield')
      onEvent?.({ type: 'leaves-battlefield', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '', destination: to, wasTapped, token: true, last });
    return { card, fromPlayer: hit.player, toPlayer: owner, tokenCeased: true };
  }
  // Permanents live in their controller's battlefield; every other zone belongs to the owner.
  const host = to === 'battlefield' ? (game.players.find(p => p.playerId === card.controllerId) || owner) : owner;
  const target = zoneArray(host.deck, to);
  if (!target)
    throw new Error(`Unsupported destination zone: ${to}`);
  if (to === 'library' && position === 'top')
    target.unshift(card);
  else if (to === 'library' && typeof position === 'number')
    target.splice(Math.min(position, target.length), 0, card);   // "third from the top" = 2 (God-Eternals)
  else
    target.push(card);
  onEvent?.({ type: 'zone-change', sourceId: card.instanceId, definitionId: card.definitionId, from, to, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '' });
  if (from === 'battlefield' && to === 'graveyard' && isCreature(definition))
    onEvent?.({ type: 'dies', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '', last });
  if (from === 'battlefield' && to !== 'battlefield')
    onEvent?.({ type: 'leaves-battlefield', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: fromController, ownerId: card.ownerId, typeLine: definition?.typeLine || '', destination: to, wasTapped, last });
  if (to === 'battlefield')
    onEvent?.({ type: 'enters-battlefield', sourceId: card.instanceId, definitionId: card.definitionId, controllerId: card.controllerId, ownerId: card.ownerId, typeLine: definition?.typeLine || '' });
  return { card, fromPlayer: hit.player, toPlayer: host };
}
function shuffled(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
/** Damage to a permanent: a planeswalker loses that much loyalty, a battle that much defense (rule 120.3), others mark it. */
export function markDamage(game, card, n) {
  const t = String(definitionFor(game, card)?.typeLine || '');
  const counter = /\bPlaneswalker\b/.test(t) && !/\bCreature\b/.test(t) ? 'loyalty' : /\bBattle\b/.test(t) && !/\bCreature\b/.test(t) ? 'defense' : null;
  if (counter && n > 0) { card.counters = card.counters || {}; card.lastCounterBefore = Number(card.counters[counter] || 0); const left = Math.max(0, Number(card.counters[counter] || 0) - n); card.counters[counter] = counter === 'loyalty' ? loyaltyAfterDamage(game, card, left) : left; return; }
  card.damageMarked = Number(card.damageMarked || 0) + n;
}
/** Tap or untap; "if a permanent with a stun counter would become untapped, instead remove a stun counter from it".
 * Returns false when a stun counter was removed instead. */
export function setTapped(card, tap) {
  if (!tap && card.tapped && Number(card.counters?.stun || 0) > 0) { card.counters.stun -= 1; if (!card.counters.stun) delete card.counters.stun; return false; }
  card.tapped = !!tap;
  return true;
}
/** Extra tests on a mass move: "that are one or more colors", "that aren't of the chosen type", "with mana value 2 or less". */
function zoneEachExtra(game, card, effect, bindings) {
  const d = definitionFor(game, card);
  if (effect.mvMode) { const v = Number(d?.manaValue ?? d?.cmc ?? 0), lim = Number(arguments[4] || 0); if (effect.mvMode === 'le' ? v > lim : v !== lim) return false; }   // "mana value X or less" / "equal to the number of charge counters" (build 111)
  if (effect.colored && !(d?.colors || []).length) return false;
  if (effect.notChosenType) {
    const t = String(bindings.chosenCreatureType || locateCardInGame(game, bindings.sourceId)?.card?.chosenCreatureType || '');
    if (t && new RegExp(`\\b${t.replace(/[^A-Za-z' -]/g, '')}\\b`, 'i').test(String(d?.typeLine || '').split(/—|-/).slice(1).join(' ')) || /\bChangeling\b/i.test(d?.oracleText || '')) return false;
  }
  if (effect.maxManaValue != null && Number(d?.manaValue ?? d?.cmc ?? 0) > effect.maxManaValue) return false;
  if (effect.notSource && card.instanceId === bindings.sourceId) return false;   // "all other creatures" (build 79)
  if (effect.exceptWords && exceptHitB133C(d, effect.exceptWords)) return false;   // b133C: "except for Giants, Wizards, and lands"
  return true;
}
export function cardMatchesFilter(game, card, filter) {
  if (typeof filter === 'string' && filter.startsWith('b120B:')) return cardFitsDescB120B(game, card, filter);   // b120B: descriptor filter
  if (!filter || filter === 'card')
    return true;
  // batch 62 review: "creature|attacking or creature|blocking" ("each attacking or blocking creature") is either whole filter; the
  // split below only handled " or " in the base type, so attackers were missed.
  if (/^[^|]+\|[^|]+ or [^|]+\|/.test(String(filter)) && String(filter).split(' or ').every(x => x.includes('|'))) return String(filter).split(' or ').some(x => cardMatchesFilter(game, card, x.trim()));
  // "creature or planeswalker": any one of the types.
  if (/ or /.test(String(filter).split('|')[0])) {
    const [base, ...conds] = String(filter).split('|');
    return base.split(/ or /).some(b => cardMatchesFilter(game, card, [b.trim(), ...conds].join('|')));
  }
  const d = definitionFor(game, card), type = String(d?.typeLine || '').toLowerCase(), text = String(d?.oracleText || '').toLowerCase();
  const f = String(filter).toLowerCase().trim();
  if (f === 'creature')
    return type.includes('creature');
  if (f === 'land')
    return type.includes('land');
  if (f === 'artifact')
    return type.includes('artifact');
  if (f === 'enchantment')
    return type.includes('enchantment');
  if (f === 'planeswalker')
    return type.includes('planeswalker');
  if (f === 'battle')
    return type.includes('battle');
  if (f === 'instant')
    return type.includes('instant');
  if (f === 'sorcery')
    return type.includes('sorcery');
  if (f === 'permanent')
    return isPermanent(d);
  if (f === 'basic land')
    return /\bbasic\b/.test(type) && /\bland\b/.test(type);
  if (f === 'nonland permanent')
    return isPermanent(d) && !type.includes('land');
  if (f === 'noncreature')
    return !type.includes('creature');
  // "creature|mv<=3": a type, then a mana value limit (Austere Command).
  if (f.includes('|')) {
    const [base, ...conds] = f.split('|');
    if (!cardMatchesFilter(game, card, base)) return false;
    const mv = Number(d?.manaValue ?? d?.cmc ?? 0);
    return conds.every(c => {
      if (c === 'attacking') return (game.combatState?.attackers || []).some(a => a.instanceId === card.instanceId);
      if (c === 'combatant') return (game.combatState?.attackers || []).some(a => a.instanceId === card.instanceId) || Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(a => a.blockerId === card.instanceId));   // b126B: attacking or blocking
      if (c === 'blocking') return Object.values(game.combatState?.blocks || {}).some(b => (b?.assignments || []).some(a => a.blockerId === card.instanceId));
      if (c === 'tapped') return !!card.tapped;
      if (c === 'modified') return isModifiedB125B(game, card);   // b125B
      if (c === 'attacked') return card.attackedTurn === game.turnNumber;
      if (c === 'notentered') return Number(card.enteredTurn) !== Number(game.turnNumber);   // b135A: Let the Galaxy Burn
      if (c === 'untapped') return !card.tapped;
      if (c.startsWith('keyword:')) return hasKeyword(card, d, c.slice(8));
      if (c.startsWith('nokeyword:')) return !hasKeyword(card, d, c.slice(10));
      if (c.startsWith('anycolor:')) return c.slice(9).toUpperCase().split(',').some(x => (d?.colors || []).includes(x));
      if (c.startsWith('anysub:')) return /changeling/i.test(text) || c.slice(7).split(',').some(w => rx(`\\b${w}s?\\b`, 'i').test(d?.typeLine || '') || (/[a-z]ie$/i.test(w) && rx(`\\b${w.slice(0, -2)}y\\b`, 'i').test(d?.typeLine || '')));   // b134A: "Allies" is the type Ally
      if (c.startsWith('subtype:')) return rx(`\\b${c.slice(8)}s?\\b`, 'i').test(d?.typeLine || '') || /changeling/i.test(text);
      if (c.startsWith('not-id:')) return card.instanceId !== c.slice(7);
      if (c.startsWith('type:')) return type.includes(c.slice(5));
      if (c.startsWith('non:')) return !type.includes(c.slice(4));
      if (c === 'nontoken') return !card.token;
      if (c.startsWith('b144b-')) return condB144B(game, card, d, c);   // b144B: monocolored
      if (c === 'b162b-multi') return (d?.colors || []).length > 1;   // b162B: multicolored (Renounce the Guilds)
      if (c.startsWith('b163c-')) return filterB163C(game, card, c);   // b163C: exact power/toughness, blocked, dealt damage this turn, controlled since the turn began
      if (c.startsWith('b170c-')) return filterB170C(game, card, c);   // b170C: printed power/toughness
      if (c.startsWith('b145b-')) return condB145B(game, card, d, c);   // b145B: colorless
      if (c.startsWith('b146c-')) return condB146C(game, card, d, c);   // b146C: colored permanent
      if (c === 'token') return !!card.token;   // b129A: "a creature token of their choice" (Sheoldred's Edict)
      if (c === 'counters') return Object.values(card.counters || {}).some(n => Number(n) > 0);
      if (c === 'nocounters') return !Object.values(card.counters || {}).some(n => Number(n) > 0);
      if (c.startsWith('nocounter:')) return !(Number(card.counters?.[c.slice(10)] || 0) > 0);
      if (c.startsWith('noncolor:')) return !(d?.colors || []).includes(c.slice(9).toUpperCase());
      if (c.startsWith('nonsub:')) return !(rx(`\\b${c.slice(7)}s?\\b`, 'i').test(d?.typeLine || '') || /changeling/i.test(text));
      if (c.startsWith('b117a-')) return condB117A(game, card, d, c);   // b117A
      if (c.startsWith('b122a-')) return condB122A(game, card, d, c, hasKeyword);   // b122A
      if (c === 'token') return !!card.token;
      if (c === 'entered') return card.enteredTurn === game.turnNumber;
      if (c.startsWith('color:')) return (d?.colors || []).includes(c.slice(6).toUpperCase());
      if (c.startsWith('counter:')) return Number(card.counters?.[c.slice(8)] || 0) > 0;
      if (c === 'basictype') return /\b(?:plains|island|swamp|mountain|forest)\b/.test(type);
      const pw = c.match(/^power(<=|>=)(\d+)$/);
      if (pw) { const p = Number(effectivePower(card, d, game)); return pw[1] === '<=' ? p <= Number(pw[2]) : p >= Number(pw[2]); }
      const m = c.match(/^mv(<=|>=)(\d+)$/);
      return !m || (m[1] === '<=' ? mv <= Number(m[2]) : mv >= Number(m[2]));
    });
  }
  if (f.startsWith('type:'))
    return type.includes(f.slice(5));
  if (f.startsWith('oracle:'))
    return text.includes(f.slice(7));
  return type.includes(f);
}
function countCards(game, controllerId, expr = {}) {
  const player = game.players.find(p => p.playerId === controllerId);
  if (!player)
    return 0;
  const zone = expr.zone || 'battlefield';
  const cards = zoneArray(player.deck, zone) || [];
  return cards.filter(c => cardMatchesFilter(game, c, expr.filter || 'card')).length;
}
function greatestStat(game, controllerId, stat = 'power', filter = 'creature', skipId = null) {
  const p = game.players.find(x => x.playerId === controllerId);
  if (!p)
    return 0;
  let best = 0;
  for (const c of p.deck?.battlefield || []) {
    if (!cardMatchesFilter(game, c, filter) || (skipId && c.instanceId === skipId))
      continue;
    const d = definitionFor(game, c);
    const n = stat === 'toughness' ? effectiveToughness(c, d, game) : effectivePower(c, d, game);
    best = Math.max(best, Number(n || 0));
  }
  return best;
}
export function resolveAmount(game, controllerId, amount, bindings = {}) {
  if (typeof amount === 'number')
    return amount;
  if (amount == null)
    return 0;
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b165A-')) return amountB165A(game, controllerId, amount, bindings);   // b165A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b152C-')) return amountB152C(game, controllerId, amount);   // b152C
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b159B-')) return amountB159B(game, controllerId, amount, bindings);   // b159B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b153B-')) return amountB153B(game, controllerId, amount, bindings);   // b153B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b155A-')) return amountB155A(game, controllerId, amount, bindings);   // b155A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b156A-')) return amountB156A(game, controllerId, amount);   // b156A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b156B-')) return amountB156B(game, controllerId, amount);   // b156B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b148C-')) return amountB148C(game, controllerId, amount, bindings);   // b148C
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b150C-')) return amountB150C(game, controllerId, amount, bindings);   // b150C
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b149B-')) return amountB149B(game, controllerId, amount, bindings);   // b149B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b142A-')) return amountB142A(game, controllerId, amount);   // b142A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b138B-')) return amountB138B(game, controllerId, amount, bindings);   // b138B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b136B-')) return amountB136B(game, controllerId, amount, bindings);   // b136B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b118B-')) return amountB118B(game, controllerId, amount, bindings);   // b118B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b152A-')) return amountB152A(game, controllerId, amount, bindings);   // b152A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b126B-')) return amountB126B(game, controllerId, amount, bindings);   // b126B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b130A-')) return amountB130A(game, controllerId, amount, bindings);   // b130A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b129A-')) return amountB129A(game, controllerId, amount, bindings);   // b129A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b127B-')) return amountB127B(game, controllerId, amount, bindings);   // b127B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b124A-')) return amountB124A(game, controllerId, amount, bindings);   // b124A
  if (amount.kind === 'b117A-mv') return mvB117A(game, bindings[amount.bind]);   // b117A
  if (amount.kind === 'b117A-stat') return statB117A(game, bindings[amount.bind], amount.stat);   // b117A
  if (amount.kind === 'b116A-life-gained') return lifeGainedB116A(game, controllerId);   // b116A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b130C-')) return amountB130C(game, controllerId, amount, bindings);   // b130C
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b131B-')) return amountB131B(game, controllerId, amount, bindings);   // b131B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b132B-')) return amountB132B(game, controllerId, amount, bindings);   // b132B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b135A-')) return amountB135A(game, controllerId, amount, bindings);   // b135A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b134A-')) return amountB134A(game, controllerId, amount, bindings);   // b134A
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b168B-')) return amountB168B(game, controllerId, amount, bindings);   // b168B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b169B-')) return amountB169B(game, controllerId, amount, bindings);   // b169B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b133B-')) return amountB133B(game, controllerId, amount, bindings);   // b133B
  if (typeof amount.kind === 'string' && amount.kind.startsWith('b122A-')) return amountB122A(game, controllerId, amount, bindings);   // b122A
  if (amount.kind === 'b114-log') return countLogB114(game, controllerId, amount, bindings);
  if (amount.kind === 'b114-prev') return prevAmountB114(game, controllerId, amount, bindings);
  if (amount.kind === 'b114-excess') return excessB114(game, bindings);
  if (amount.kind === 'b114-named-gy' || amount.kind === 'b114-opp-lost') return countOtherB114(game, controllerId, amount);
  if (amount.kind === 'b114-counters-on') { const h = locateCardInGame(game, amount.bind === 'sourceId' ? bindings.sourceId : (bindings[amount.bind] || (amount.bind === 'eventCard' ? bindings.sourceId : null))); return Math.max(0, Number(h?.card?.counters?.[amount.counter] || 0)); }
  if (typeof amount === 'string') {
    if (/^\d+$/.test(amount))
      return Number(amount);
    if (amount.toUpperCase() === 'X')
      return Math.max(0, Number(bindings.X ?? bindings.x ?? 0));
    const n = numberFromText(amount);
    return n == null ? 0 : n;
  }
  if (amount.kind === 'count' && amount.minus)   // "for each other attacking creature" (Paladin Class): one fewer
    return Math.max(0, resolveAmount(game, controllerId, { ...amount, minus: 0 }, bindings) - Number(amount.minus));
  if (amount.kind === 'count' && amount.exceptBind) {   // batch 26 review: "for each other creature you control" leaves out the subject itself
    const n = resolveAmount(game, controllerId, { ...amount, exceptBind: undefined }, bindings);
    const hit = bindings?.[amount.exceptBind] ? locateCardInGame(game, bindings[amount.exceptBind]) : null;
    const owner = hit?.card?.controllerId || hit?.player?.playerId;
    const counted = amount.all || owner === (amount.controllerId || controllerId);
    return Math.max(0, n - (hit && hit.zone === (amount.zone || 'battlefield') && counted && cardMatchesFilter(game, hit.card, amount.filter || 'card') ? 1 : 0));
  }
  if (amount.kind === 'count')
    return amount.all ? game.players.filter(p => !p.eliminated).reduce((n, p) => n + countCards(game, p.playerId, amount), 0) : countCards(game, amount.controllerId || controllerId, amount);
  if (amount.kind === 'opponents')
    return Math.max(0, (game.players || []).filter(p => !p.eliminated && p.playerId !== controllerId).length);
  if (amount.kind === 'hand-size') {
    const p = game.players.find(x => x.playerId === (amount.playerId || bindings[amount.playerBind] || controllerId));
    return p?.deck?.hand?.length || 0;
  }
  if (amount.kind === 'life-total') {
    const p = game.players.find(x => x.playerId === (amount.playerId || bindings[amount.playerBind] || controllerId));
    return Number(p?.life || 0);
  }
  if (amount.kind === 'greatest-power')
    return greatestStat(game, controllerId, 'power', amount.filter || 'creature', amount.other ? bindings?.sourceId : null);
  if (amount.kind === 'greatest-toughness')
    return greatestStat(game, controllerId, 'toughness', amount.filter || 'creature', amount.other ? bindings?.sourceId : null);
  if (amount.kind === 'half-life') {
    const p = game.players.find(x => x.playerId === (bindings[amount.playerBind] || amount.playerId || controllerId));
    const life = Math.max(0, Number(p?.life || 0));
    return amount.roundUp ? Math.ceil(life / 2) : Math.floor(life / 2);
  }
  if (amount.kind === 'bound-power') {
    const hit = locateCardInGame(game, bindings[amount.bind]);
    return hit ? Math.max(0, effectivePower(hit.card, definitionFor(game, hit.card), game)) : 0;
  }
  if (amount.kind === 'stack-mana-value') {
    const obj = (game.stack || []).find(x => x.id === bindings[amount.stackBind]);
    const d = obj?.card ? definitionFor(game, obj.card) : null;
    return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
  }
  if (amount.kind === 'source-power') {
    const hit = locateCardInGame(game, amount.sourceId || bindings.sourceId);
    if (hit && hit.zone !== 'battlefield' && bindings.eventCounters && bindings.eventCard === hit.card.instanceId) {   // b122B: "When this creature dies, … its power" (Flesh Carver): last known, printed power plus the counters it had
      const p = Number(bindings.eventLastPower ?? definitionFor(game, hit.card)?.power), c = bindings.eventCounters;
      return Math.max(0, (Number.isFinite(p) ? p : 0) + Number(c['+1/+1'] || 0) - Number(c['-1/-1'] || 0));
    }
    if (hit && hit.zone !== 'battlefield' && bindings.sacrificedId && bindings.sacrificedId === hit.card.instanceId && bindings.sacrificedPower != null) return Math.max(0, Number(bindings.sacrificedPower));   // batch 28 review: "Sacrifice this creature: … X is three times this creature's power" (Rootwire Amalgam): its power as it was sacrificed
    return hit ? effectivePower(hit.card, definitionFor(game, hit.card), game) : 0;
  }
  if (amount.kind === 'source-toughness') {
    const hit = locateCardInGame(game, amount.sourceId || bindings.sourceId);
    return hit ? effectiveToughness(hit.card, definitionFor(game, hit.card), game) : 0;
  }
  if (amount.kind === 'binding')   // "that many" with nothing counted first is the trigger's amount (Niv-Mizzet, Visionary: the damage dealt)
    return Math.max(0, Number((amount.bind === 'thatMany' && bindings.thatMany === undefined ? bindings.eventAmount : bindings[amount.bind]) || 0));
  if (amount.kind === 'died-this-turn')
    return game.creaturesDied?.turn === game.turnNumber ? Number(game.creaturesDied.n || 0) : 0;
  if (amount.kind === 'devotion') {
    // Mana symbols of that color among the mana costs of permanents you control (hybrid counts once).
    const p = game.players.find(x => x.playerId === controllerId);
    return (p?.deck?.battlefield || []).reduce((n, c) => n + (String(definitionFor(game, c)?.manaCost || '').match(/\{[^}]+\}/g) || []).filter(sym => sym.includes(amount.color)).length, 0);
  }
  if (amount.kind === 'times')
    return Number(amount.n || 1) * resolveAmount(game, controllerId, amount.of, bindings);
  if (amount.kind === 'spells-cast-this-turn')
    return (game.players.find(x => x.playerId === controllerId)?.counters?.castThisTurn || []).filter(x => (!amount.types || amount.types.some(t => new RegExp(`\\b${t}\\b`, 'i').test(x.typeLine || ''))) && (!amount.notFromHand || (x.fromZone && x.fromZone !== 'hand'))).length;   // b135C: notFromHand
  if (amount.kind === 'b101-source-counters') {
    const hit = locateCardInGame(game, amount.that ? (bindings.thatCard || bindings.eventCard) : amount.it && bindings.eventCard && bindings.eventCard !== bindings.sourceId ? bindings.eventCard : bindings.sourceId);
    const counters = (hit && hit.zone === 'battlefield' ? hit.card.counters : (bindings.eventCounters || hit?.card?.counters)) || {};
    return amount.counter === '*' ? Object.values(counters).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0) : Number(counters[amount.counter] || 0);
  }
  if (amount.kind === 'b101-chosen-type') {
    const p = game.players.find(x => x.playerId === (amount.who === 'ref' ? (bindings[amount.playerBind] || bindings.eventPlayer) : controllerId)), src = locateCardInGame(game, bindings.sourceId);
    const type = String(bindings.chosenCreatureType || src?.card?.chosenCreatureType || '').trim();
    if (!type) return 0;
    const re = new RegExp(`\\b${type.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return (p?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, amount.filter) && (re.test(String(definitionFor(game, c)?.typeLine || '').split('—')[1] || '') || (/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') && /changeling/i.test(definitionFor(game, c)?.oracleText || '')))).length;
  }
  if (amount.kind === 'b101-attackers-sharing') {
    const me = locateCardInGame(game, bindings.eventCard || bindings.sourceId);
    const subs = c => { const d = definitionFor(game, c); return /changeling/i.test(d?.oracleText || '') ? ['*'] : (String(d?.typeLine || '').split('—')[1] || '').trim().split(/\s+/).filter(Boolean); };
    if (!me) return 0;
    const mine = subs(me.card);
    let n = 0;
    for (const a of game.combatState?.attackers || []) {
      if (a.instanceId === me.card.instanceId) continue;
      const o = locateCardInGame(game, a.instanceId), theirs = o ? subs(o.card) : [];
      if (o && mine.length && theirs.length && (mine.includes('*') || theirs.includes('*') || mine.some(x => theirs.includes(x)))) n++;
    }
    return n;
  }
  if (amount.kind === 'b101-domain' || amount.kind === 'b101-colors' || amount.kind === 'b101-grave-types') {
    const p = game.players.find(x => x.playerId === (amount.ref ? (bindings[amount.playerBind] || bindings.eventPlayer) : controllerId)), seen = new Set();
    if (amount.kind === 'b101-domain') for (const c of p?.deck?.battlefield || []) { const t = String(definitionFor(game, c)?.typeLine || ''); if (/\bLand\b/.test(t)) for (const b of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (new RegExp(`\\b${b}\\b`).test(t)) seen.add(b); }
    if (amount.kind === 'b101-colors') for (const c of p?.deck?.battlefield || []) for (const k of definitionFor(game, c)?.colors || []) seen.add(k);
    if (amount.kind === 'b101-grave-types') for (const c of (amount.all ? game.players.filter(q => !q.eliminated).flatMap(q => q.deck?.graveyard || []) : p?.deck?.graveyard || [])) for (const b of ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery']) if (new RegExp(`\\b${b}\\b`).test(String(definitionFor(game, c)?.typeLine || ''))) seen.add(b);
    return seen.size;
  }
  if (amount.kind === 'source-counters')
    { const hit = locateCardInGame(game, bindings.sourceId);   // b119C: a creature that died counts the counters it had (eventCounters)
      return Number(((hit && hit.zone !== 'battlefield' && bindings.eventCounters && bindings.eventCard === bindings.sourceId ? bindings.eventCounters : hit?.card?.counters) || {})[amount.counter] || 0); }
  // "that creature's power" with nothing targeted: the creature sacrificed to cast it (Twisted Justice), else the other
  // creature of the event (the one that entered or died), else the event's card.
  if (amount.kind === 'b101-that-power' && bindings.sacrificedPower != null) return Math.max(0, Number(bindings.sacrificedPower) || 0);
  if (amount.kind === 'b101-its-power' || amount.kind === 'b101-that-power') {
    const hit = locateCardInGame(game, (amount.kind === 'b101-that-power' ? bindings.thatCard : null) || bindings.eventCard || bindings.sourceId);
    if (!hit) return 0;
    if (hit.zone === 'battlefield') return Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
    const p = Number(bindings.eventLastPower ?? definitionFor(game, hit.card)?.power);   // last known: printed power plus its counters when it left
    const c = bindings.eventCounters || {};
    return Math.max(0, (Number.isFinite(p) ? p : 0) + Number(c['+1/+1'] || 0) - Number(c['-1/-1'] || 0));
  }
  if (amount.kind === 'event-card-power') {
    const hit = locateCardInGame(game, bindings.eventCard);
    return hit ? Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0)) : 0;
  }
  if (amount.kind === 'sum')
    return (amount.parts || []).reduce((n, x) => n + resolveAmount(game, controllerId, x, bindings), 0);
  if (amount.kind === 'half') {
    const v = resolveAmount(game, controllerId, amount.of, bindings);
    return amount.round === 'up' ? Math.ceil(v / 2) : Math.floor(v / 2);
  }
  if (String(amount.kind).startsWith('b111-')) return evalAmountB111(game, controllerId, amount, bindings);
  const b101 = evalAmountB101(game, controllerId, amount, bindings, { definitionFor, locateCardInGame, effectivePower, effectiveToughness, hasKeyword, resolveAmount });
  if (b101 !== undefined) return b101;
  return 0;
}
function targetPlayers(game, controllerId, scope, targetId) {
  if (targetId) {
    const p = game.players.find(x => x.playerId === targetId);
    return p ? [p] : [];
  }
  if (scope === 'you')
    return game.players.filter(x => x.playerId === controllerId);
  if (scope === 'opponents' || scope === 'each-opponent')
    return game.players.filter(x => x.playerId !== controllerId && !x.eliminated);
  if (scope === 'all-players' || scope === 'each-player')
    return game.players.filter(x => !x.eliminated);
  return [];
}
function addCounter(card, name, amount) { card.counters = card.counters || {}; card.counters[name] = Math.max(0, Number(card.counters[name] || 0) + Number(amount || 0)); if (card.counters[name] === 0)
  delete card.counters[name]; }
function makeToken(game, controller, effect, serial) {
  const subtype = effect.subtype || effect.name || effect.tokenName || 'Creature';
  const tokenDefId = `token:${effect.name || effect.tokenName || subtype}:${effect.power ?? ''}/${effect.toughness ?? ''}:${effect.typeLine || ''}${effect.oracleText && effect.typeLine && /Creature/.test(effect.typeLine) ? `:${effect.oracleText}` : ''}`;   // (two Rat tokens with different rules text are different tokens)
  if (!game.cardDefinitions[tokenDefId])
    game.cardDefinitions[tokenDefId] = {
      definitionId: tokenDefId, name: effect.name || effect.tokenName || subtype || 'Token', manaCost: '',
      typeLine: effect.typeLine || `Token Creature — ${subtype}`, oracleText: effect.oracleText || ((effect.keywords || []).includes('decayed') ? 'Decayed' : ''), /* b196A: decayed is enforced from the rules text */ power: effect.power ?? null, toughness: effect.toughness ?? null,
      keywords: effect.keywords || [], colorIdentity: [], colors: effect.colors || [], imageUris: null, set: 'token', language: 'en', collectorNumber: '', hydrationStatus: 'complete', ...(effect.loyalty !== undefined ? { loyalty: effect.loyalty } : {})
    };
  return { instanceId: `${controller.playerId}:${tokenDefId}:${Date.now()}:${serial}:${Math.random().toString(36).slice(2, 7)}`, definitionId: tokenDefId, ownerId: controller.playerId, controllerId: controller.playerId, zone: 'battlefield', tapped: !!effect.tapped, counters: {}, attachments: [], temporaryEffects: [], enteredTurn: game.turnNumber, controlSinceTurn: game.turnNumber, token: true };
}
/** A token that enters attacking (it was never declared as an attacker, so "whenever … attacks" doesn't trigger for it): it attacks the player the triggering
 *  creature attacks, else the one your other attackers attack, else your first opponent. Outside combat it just enters. */
function enterAttacking(game, controllerId, token, bindings) {
  const cs = game.combatState;
  if (!cs || !Array.isArray(cs.attackers) || !/combat|attackers|blockers|damage/.test(String(game.phase))) return;
  const by = id => cs.attackers.find(a => a.instanceId === id);
  const opp = (game.players || []).find(p => !p.eliminated && p.playerId !== controllerId);
  const defenderId = by(bindings.eventCard)?.defenderId || by(bindings.sourceId)?.defenderId || bindings.defendingPlayer || cs.attackers.find(a => a.playerId === controllerId)?.defenderId || opp?.playerId;
  if (!defenderId) return;
  cs.attackers.push({ playerId: controllerId, instanceId: token.instanceId, defenderId, targetId: null, blocksConfirmed: false });
  if (!(cs.defenders || []).includes(defenderId)) cs.defenders = [...(cs.defenders || []), defenderId];
  token.attacking = defenderId; token.attackedTurn = game.turnNumber;
}
export const enterAttackingB130C = (...a) => enterAttacking(...a);   // b130C: Kaalia
export const makeTokenB116B = (...a) => makeToken(...a);   // b116B: Role tokens (effects-b116B.js)
export function checkLethal(game, targetId, notes, bindings) {
  const hit = locateCardInGame(game, targetId);
  if (!hit || hit.zone !== 'battlefield')
    return;
  const d = definitionFor(game, hit.card);
  if (!isCreature(d))
    return;
  const toughness = effectiveToughness(hit.card, d, game);
  const lethal = toughness <= 0 || Number(hit.card.damageMarked || 0) >= toughness || !!hit.card.deathtouchDamage;
  if (!lethal)
    return;
  if (toughness > 0 && (isIndestructible(hit.card, d, game) || regenerates(game, hit.card, notes)))
    return;
  const name = d?.name || 'Creature';
  moveCard(game, targetId, 'graveyard', { onEvent: e => emit(bindings, e) });
  notes.push(`${name} is put into its owner's graveyard for lethal damage.`);
}
function resolveBoundId(effect, bindings) { return effect.targetId || effect.cardId || effect.playerId || bindings[effect.bind] || bindings[effect.targetBind] || null; }
function resolveSelectionIds(effect, bindings) {
  const raw = effect.ids || effect.cardIds || bindings[effect.bind] || bindings[effect.cardsBind] || [];
  if (Array.isArray(raw))
    return raw;
  if (raw && typeof raw === 'object')
    return raw;
  return raw ? [raw] : [];
}
export function changeControl(game, targetId, newControllerId, { untilEndOfTurn = false, bindings = {} } = {}) {
  const hit = locateCardInGame(game, targetId);
  if (!hit || hit.zone !== 'battlefield')
    throw new Error('Control-change target is no longer on the battlefield.');
  const oldControllerId = hit.card.controllerId || hit.player.playerId;
  const newController = game.players.find(p => p.playerId === newControllerId);
  if (!newController)
    throw new Error('New controller is unavailable.');
  const [card] = hit.array.splice(hit.index, 1);
  card.controllerId = newControllerId;
  newController.deck.battlefield.push(card);
  if (newControllerId !== oldControllerId && card.temporaryEffects) card.temporaryEffects = card.temporaryEffects.filter(e => !e?.whileControllerB206A || e.whileControllerB206A === newControllerId);   // b206A: Vislor's goad ends
  if (newControllerId !== oldControllerId && (card.temporaryEffects || []).some(e => e?.b201AUnattach)) card.attachedTo = null;   // b201A: Ogre Geargrabber's controller lost it
  if (untilEndOfTurn) {
    card.temporaryEffects = card.temporaryEffects || [];
    card.temporaryEffects.push({ kind: 'control', previousControllerId: oldControllerId, expires: 'cleanup' });
  }
  emit(bindings, { type: 'control-changed', sourceId: card.instanceId, definitionId: card.definitionId, fromControllerId: oldControllerId, controllerId: newControllerId });
  return card;
}
function applyScry(game, player, effect, bindings, notes) {
  const amount = Math.max(0, resolveAmount(game, player.playerId, effect.amount, bindings));
  const top = player.deck.remainingLibrary.slice(0, amount);
  const decision = bindings[effect.bind] || effect.decision || {};
  const topIds = Array.isArray(decision.top) ? decision.top : top.map(c => c.instanceId);
  const bottomIds = Array.isArray(decision.bottom) ? decision.bottom : [];
  const allowed = new Set(top.map(c => c.instanceId));
  if ([...topIds, ...bottomIds].some(id => !allowed.has(id)))
    throw new Error('Scry selection contains a card outside the viewed cards.');
  if (new Set([...topIds, ...bottomIds]).size !== top.length)
    throw new Error('Every viewed card must be placed on top or bottom during scry.');
  player.deck.remainingLibrary.splice(0, top.length);
  const byId = new Map(top.map(c => [c.instanceId, c]));
  // topIds is ordered top-first. Prepend in one operation to preserve that order.
  player.deck.remainingLibrary.unshift(...topIds.map(id => byId.get(id)));
  player.deck.remainingLibrary.push(...bottomIds.map(id => byId.get(id)));
  notes.push(`${player.displayName} scries ${amount}.`);
  emit(bindings, { type: 'scry', playerId: player.playerId, controllerId: player.playerId, amount, looked: top.length });   // b155A: looked = the cards really looked at
}
function applySurveil(game, player, effect, bindings, notes) {
  const amount = Math.max(0, resolveAmount(game, player.playerId, effect.amount, bindings));
  const top = player.deck.remainingLibrary.slice(0, amount);
  const decision = bindings[effect.bind] || effect.decision || {};
  const keepIds = Array.isArray(decision.top) ? decision.top : top.map(c => c.instanceId);
  const graveIds = Array.isArray(decision.graveyard) ? decision.graveyard : [];
  const allowed = new Set(top.map(c => c.instanceId));
  if ([...keepIds, ...graveIds].some(id => !allowed.has(id)) || new Set([...keepIds, ...graveIds]).size !== top.length)
    throw new Error('Every surveilled card must be placed on top or into the graveyard.');
  player.deck.remainingLibrary.splice(0, top.length);
  const byId = new Map(top.map(c => [c.instanceId, c]));
  player.deck.remainingLibrary.unshift(...keepIds.map(id => byId.get(id)));
  for (const id of graveIds) {
    const c = byId.get(id);
    c.zone = 'graveyard';
    player.deck.graveyard.push(c);
    emit(bindings, { type: 'mill', playerId: player.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1, surveil: true });
  }
  notes.push(`${player.displayName} surveils ${amount}.`);
  emit(bindings, { type: 'surveil', playerId: player.playerId, controllerId: player.playerId, amount });
}
function applyProliferate(game, controller, effect, bindings, notes) {
  const selections = bindings[effect.bind] || effect.selections || [];
  // Proliferate may legally choose nothing.
  if (!Array.isArray(selections))
    throw new Error('Proliferate choices are unavailable.');
  for (const s of selections) {
    if (s.kind === 'player') {
      const p = game.players.find(x => x.playerId === s.id);
      if (!p)
        continue;
      if (s.counter === 'poison')
        p.poison = Number(p.poison || 0) + 1;
      else {
        p.counters = p.counters || {};
        p.counters[s.counter] = Number(p.counters[s.counter] || 0) + 1;
      }
    }
    else {
      const hit = locateCardInGame(game, s.id);
      if (hit?.zone === 'battlefield')
        addCounter(hit.card, s.counter, 1);
    }
  }
  notes.push(`${controller.displayName} proliferates.`);
  emit(bindings, { type: 'proliferated', playerId: controller.playerId, controllerId: controller.playerId });
}
export function preventDamage(game, targetId, amount, sourceId = null) { const dealtB210B = preventDamageB210B(game, targetId, amount, sourceId); noteDamageB210B(game, targetId, sourceId, dealtB210B); return dealtB210B; }   // b210B: what dealt damage this turn
function preventDamageB210B(game, targetId, amount, sourceId) { let left = Math.max(0, Number(amount || 0)); if (game.unpreventableTurn === game.turnNumber) return left; if (left > 0 && damageStopped(game, targetId, sourceId)) return 0; if (doomedB210A(game, targetId, left)) return 0; /* b210A: Kill-Suit Cultist */ const hit = locateCardInGame(game, targetId); if (left > 0 && hit?.zone === 'battlefield' && Number(hit.card?.counters?.shield || 0) > 0) {
  hit.card.counters.shield = Math.max(0, Number(hit.card.counters.shield) - 1);
  return 0;
} for (const shield of game.damagePrevention || []) {
  if (left <= 0)
    break;
  if ((!shield.anyTarget && shield.targetId !== targetId) || (shield.sourceId && shield.sourceId !== sourceId) || Number(shield.amount || 0) <= 0 || !shieldFitsB111(game, shield, targetId, sourceId))
    continue;
  const used = Math.min(left, Number(shield.amount || 0));
  if (shield.countPrevented) { game.preventedCount = game.preventedCount || {}; const k = `${game.turnNumber}:${targetId}`; game.preventedCount[k] = Number(game.preventedCount[k] || 0) + used; }   // "for each 1 damage prevented this way"
  if (shield.countersB190A && hit?.zone === 'battlefield') addCounter(hit.card, shield.countersB190A, used);   // b190A: Test of Faith
  shield.amount = shield.oneShot ? 0 : shield.amount - used;   // "the next time … prevent that damage" is used up by the first damage
  left -= used;
  if (shield.b190B) preventedB190B(game, shield, sourceId, used);   // b190B: Samite Ministration
  if (shield.b192A) preventedB192A(game, shield, sourceId, used);   // b192A: Deflecting Palm
  if (shield.b179B) queueRedirectB179B(game, shield, used, sourceId);   // b179B: the damage is dealt to the redirect target instead
  if (shield.b207A) preventedB207A(game, shield, used, queueB207A);   // b207A: Awe Strike
  if (shield.b210B) preventedB210B(game, shield, sourceId, used);   // b210B
  if (shield.b211C) preventedB211C(game, shield, sourceId, used);   // b211C: Comeuppance
} game.damagePrevention = (game.damagePrevention || []).filter(s => Number(s.amount || 0) > 0); flushRedirectB179B(game); return left; }
// Last-known information about the card an effect just moved, for follow-up sentences such as
// "Its controller gains life equal to its power."
function rememberLast(game, bindings, hit, def) {
  bindings.lastMoved = [hit.card.instanceId];
  bindings.__lastController = hit.zone === 'battlefield' ? (hit.card.controllerId || hit.player?.playerId) : hit.player?.playerId;
  bindings.__lastPower = /Creature/i.test(def?.typeLine || '') ? Math.max(0, effectivePower(hit.card, def, game)) : 0;
  bindings.__lastToughness = /Creature/i.test(def?.typeLine || '') ? Math.max(0, effectiveToughness(hit.card, def, game)) : 0;
  bindings.__lastManaValue = Math.max(0, Number(def?.manaValue ?? def?.cmc ?? 0));
}
function applyEffectsUnsafe(game, controllerId, effects = [], bindings = {}) {
  const outer = EXILER, outerCur = CUR;
  EXILER = bindings.sourceId || null; CUR = bindings;
  // "… this way": every event this resolution sends is kept on its bindings (not saved with them) for the conditions that read it (effects-b114.js).
  if (bindings && !bindings.__logWrapped) {
    const log = [], outerEvent = bindings.onEvent;
    Object.defineProperty(bindings, '__log', { value: log, enumerable: false, configurable: true });
    Object.defineProperty(bindings, '__logWrapped', { value: true, enumerable: false, configurable: true });
    Object.defineProperty(bindings, '__fxSeq', { value: 0, enumerable: false, configurable: true, writable: true });
    Object.defineProperty(bindings, 'onEvent', { value: e => { if (e?.type === 'discard' && !e.cost && !e.byController) e.byController = controllerId; /* b190B: who caused the discard */ replaceDiscardB209A(game, e, outerEvent); /* b209A */ if (log.length < 500) log.push({ ...e, __fx: bindings.__fxSeq }); return outerEvent?.(e); }, enumerable: !!outerEvent || Object.prototype.propertyIsEnumerable.call(bindings, 'onEvent'), configurable: true, writable: true });
  }
  try { return applyEffectsBody(game, controllerId, effects, bindings); }
  finally { EXILER = outer; CUR = outerCur; }
}
function applyEffectsBody(game, controllerId, effects = [], bindings = {}) {
  const controller = game.players.find(p => p.playerId === controllerId);
  if (!controller)
    throw new Error('Effect controller is unavailable.');
  const notes = [];
  if (!bindings.eventCard && bindings.sourceId) bindings.eventCard = bindings.sourceId;
  prepareBindings(game, bindings);
  for (let effect of effects || []) {
    if (bindings.__logWrapped) bindings.__fxSeq++;   // which instruction an event came from ("that many" after it: effects-b114.js)
    tickB210B(game);   // b210B: "the next time" shields (one instruction = one damage event)
    if (effect.soft && effect.bind && !effect.targetId && effect.kind !== 'copy-stack') { const id = bindings[effect.bind]; const h = id && locateCardInGame(game, id); if (!h || h.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); continue; } }
    // "Its controller creates …": remember who controlled the target before it moves, then do it for them.
    if (effect.optionalTarget && effect.bind && !bindings[effect.bind]) { notes.push('No target was chosen.'); continue; }
    // "If you control three or more artifacts, …": checked as it resolves; if not, the effects that follow do nothing.
    if (effect.kind === 'condition') {
      if (bindings.skipEffects > 0) { bindings.skipEffects--; bindings.__condMemo = null; continue; }
      // batch 23 review: "If you control no X, create an X. Otherwise, …" compiles the "Otherwise" as the same test negated; it uses the first
      // answer, not a fresh check after the first branch changed what is tested.
      const condKey = JSON.stringify({ ...effect, negate: undefined, skip: undefined, failNote: undefined });
      const holds = effect.negate && bindings.__condMemo?.key === condKey ? bindings.__condMemo.holds : conditionHolds(game, controllerId, effect, bindings);
      bindings.__condMemo = effect.negate ? null : { key: condKey, holds };
      if (effect.negate ? holds : !holds) { bindings.skipEffects = effect.skip || 0; if (!effect.negate) notes.push(effect.failNote || 'The condition is not met.'); }
      continue;
    }
    if (effect.kind === 'b114-attacked-damage' && !(bindings.skipEffects > 0)) {   // Scorch Spitter: becomes an ordinary damage effect to what it attacks
      const id = attackedByB114(game, bindings);
      if (!id) { notes.push('It is not attacking.'); continue; }
      bindings.__attacked = id; effect = { kind: 'damage', amount: effect.amount, bind: '__attacked', sourceName: effect.sourceName };
    }
    if (effect.kind === 'b116A-attacked-damage' && !(bindings.skipEffects > 0)) {   // b116A: Raid Bombardment: damage to what the trigger's creature attacks
      const id = attackedByB116A(game, bindings);
      if (!id) { notes.push('That creature is not attacking.'); continue; }
      bindings.__attacked = id; effect = { kind: 'damage', amount: effect.amount, bind: '__attacked', sourceName: effect.sourceName };
    }
    if (effect.kind === 'b116A-counter-that' && !(bindings.skipEffects > 0)) {   // b116A: Glyph Keeper: the spell or ability that targeted this permanent
      const sid = stackObjectTargetingB116A(game, bindings);
      if (!sid) { notes.push('That spell or ability is no longer on the stack.'); continue; }
      bindings.__counterThat = sid; effect = { kind: 'counter-any', bind: '__counterThat' };
    }
    if (effect.kind === 'b116A-copy-commander' && !(bindings.skipEffects > 0)) {   // b116A: Fury Storm, Skull Storm: one copy per time the commander was cast from the command zone ("copy-stack" makes at least one)
      const n = commanderCastsB116A(game, controllerId);
      if (n < 1) { notes.push('The commander has not been cast from the command zone, so there are no copies.'); continue; }
      effect = { kind: 'copy-stack', bind: 'eventStackId', soft: true, times: n, retarget: !!effect.retarget };
    }
    if (effect.kind === 'b116A-double-pt') { if (!(bindings.skipEffects > 0)) applyDoublePtB116A(game, effect, bindings, notes, resolveBoundId); else bindings.skipEffects--; continue; }   // b116A
    if (effect.kind === 'b115A-power-each' && !(bindings.skipEffects > 0)) { effect = prepPowerEachB115A(game, effect, bindings, notes, effectivePower); if (!effect) continue; }   // b115A: becomes an ordinary damage-each
    if (effect.kind === 'b115A-exile-top' || effect.kind === 'b115A-becomes-blocked') { if (!(bindings.skipEffects > 0)) applyB115A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); else bindings.skipEffects--; continue; }   // b115A
    if (effect.kind === 'b115B-damage-other' && !(bindings.skipEffects > 0)) {   // b115B: "any other target" is any target but the source itself
      if (bindings[effect.bind] && bindings[effect.bind] === bindings.sourceId) { notes.push('The source cannot be its own target; no damage is dealt.'); continue; }
      effect = { kind: 'damage', amount: effect.amount, bind: effect.bind, sourceName: effect.sourceName };
    }
    if (effect.bind === '__lastMade') bindings.__lastMade = [...(bindings.lastCreated || [])].pop() || [...(bindings.lastMoved || [])].pop() || null;   // b121A: also for catalog kinds (animate): "That creature is a black Zombie …" after a return
    if (!(bindings.skipEffects > 0) && applyCatalogEffect(game, controllerId, effect, bindings, notes)) continue;
    if (effect.kind === 'flicker') {
      const id = resolveBoundId(effect, bindings), hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer there.'); continue; }
      const name = cardName(game, hit.card), owner = hit.card.ownerId, token = !!hit.card.token;
      moveCard(game, id, 'exile', { onEvent: e => emit(bindings, e) });
      if (token) { notes.push(`${name} is exiled and the token ceases to exist.`); continue; }
      moveCard(game, id, 'battlefield', { controllerId: effect.yours ? controllerId : owner, onEvent: e => emit(bindings, e) });
      notes.push(`${name} is exiled and returns to the battlefield.`);
      continue;
    }
    if (effect.kind === 'wheel') {
      const players = game.players.filter(p => !p.eliminated);
      let greatest = 0;
      for (const p of players) { greatest = Math.max(greatest, p.deck.hand.length); notes.push(...applyEffectsUnsafe(game, p.playerId, [{ kind: 'discard-hand', scope: 'you', countBind: 'wheelCount' }], bindings)); }
      const n = effect.amount === 'greatest' ? greatest : Number(effect.amount || 0);
      for (const p of players) notes.push(...applyEffectsUnsafe(game, p.playerId, [{ kind: 'draw', scope: 'you', amount: n }], bindings));
      continue;
    }
    if (effect.kind === 'chaos-warp') {
      const id = resolveBoundId(effect, bindings), hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The permanent is no longer there.'); continue; }
      const owner = game.players.find(p => p.playerId === hit.card.ownerId) || hit.player, name = cardName(game, hit.card);
      moveCard(game, id, 'library', { position: 'top', onEvent: e => emit(bindings, e) });
      const lib = owner.deck.remainingLibrary;
      for (let j = lib.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [lib[j], lib[k]] = [lib[k], lib[j]]; }
      const top = lib[0], td = top && definitionFor(game, top);
      notes.push(`${owner.displayName} shuffles ${name} into their library and reveals ${td?.name || 'nothing'}.`);
      if (top && isPermanent(td)) { moveCard(game, top.instanceId, 'battlefield', { controllerId: owner.playerId, onEvent: e => emit(bindings, e) }); notes.push(`${td.name} is put onto the battlefield.`); }
      continue;
    }
    if (effect.kind === 'hand-to-battlefield') {
      const id = bindings[effect.bind], i = controller.deck.hand.findIndex(c => c.instanceId === id);
      if (i < 0) { notes.push('No land was put onto the battlefield.'); continue; }
      moveCard(game, id, 'battlefield', { controllerId, onEvent: e => emit(bindings, e) });
      notes.push(`${controller.displayName} puts ${cardName(game, locateCardInGame(game, id)?.card)} onto the battlefield.`);
      continue;
    }
    if (effect.kind === 'hand-to-top') {
      // Brainstorm: the chosen cards (now in hand) go on top, the first chosen on the very top.
      const ids = [...(bindings[effect.bind]?.top || [])];
      for (const id of ids.reverse()) {
        const i = controller.deck.hand.findIndex(c => c.instanceId === id);
        if (i < 0) continue;
        const [card] = controller.deck.hand.splice(i, 1);
        card.zone = 'library';
        controller.deck.remainingLibrary.unshift(card);
      }
      notes.push(`${controller.displayName} puts ${ids.length} card${ids.length === 1 ? '' : 's'} back on top of their library.`);
      continue;
    }
    if (effect.kind === 'source-to-library-top') {
      if (bindings.skipEffects > 0) { bindings.skipEffects--; continue; }   // batch 51 review: a failed "If …" before it skips it (the general skip check comes later)
      const hit = locateCardInGame(game, bindings.sourceId);
      if (hit && hit.zone === 'battlefield') { moveCard(game, bindings.sourceId, 'library', { position: 'top', onEvent: e => emit(bindings, e) }); notes.push(`${cardName(game, hit.card)} goes on top of its owner's library.`); }
      continue;
    }
    if (effect.kind === 'delay') {
      if (bindings.skipEffects > 0) { bindings.skipEffects--; continue; }   // b140B: a failed "If …" condition before a delayed trigger skips it too (the skip check below is never reached)
      // Leave a delayed trigger. Amounts known now are fixed now; "its controller …" decides who it belongs to.
      const owner = effect.effects.find(e => e.forPlayerBind) ? bindings[effect.effects.find(e => e.forPlayerBind).forPlayerBind] : controllerId;
      const fixed = effect.effects.map(e => {
        const out = { ...e, forPlayerBind: null };
        if (e.bind && typeof bindings[e.bind] === 'string' && !e.targetId) out.targetId = bindings[e.bind];
        // "Sacrifice it / them at the beginning of the next end step": the tokens or cards this effect just made or moved.
        if (e.fromBind === '__recent') out.ids = [...(bindings.lastCreated?.length ? bindings.lastCreated : bindings.lastMoved?.length ? bindings.lastMoved : [bindings.eventCard].filter(Boolean))];
        if (e.amount && typeof e.amount === 'object' && e.amount.kind === 'binding' && bindings[e.amount.bind] !== undefined) out.amount = Number(bindings[e.amount.bind] || 0);
        if (e.amount && typeof e.amount === 'object' && e.amount.kind === 'b101-prevented') out.amount = { ...e.amount, targetId: bindings[e.amount.bind] };   // Sacred Boon: the damage prevented this turn for that creature
        return out;
      });
      // batch 31 review: "at the beginning of your next main phase" (Mana Drain) during your own precombat main or combat is this turn's
      // postcombat main, not next turn's first one.
      if (effect.when?.event === 'precombat-main-start' && effect.when.whose === 'owner' && !effect.when.sameTurn && game.activePlayerId === (owner || controllerId)
        && ['precombat-main', 'begin-combat', 'declare-attackers', 'declare-blockers', 'combat-damage', 'end-combat', 'combat'].includes(game.phase))
        effect = { ...effect, when: { ...effect.when, event: 'postcombat-main-start', sameTurn: true } };
      const src = locateCardInGame(game, bindings.sourceId)?.card || (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId)?.card;
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId: owner || controllerId, ownerId: controllerId, when: { ...effect.when, afterTurn: effect.when.sameTurn || effect.when.event === 'end-combat' ? game.turnNumber - 1 : game.turnNumber }, effects: fixed, requirements: effect.requirements || [], sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null, sourceName: (src && cardName(game, src)) || 'Delayed effect' }];
      notes.push(`${cardName(game, src) || 'It'} will do the rest ${effect.when.event === 'upkeep' ? "at the next turn's upkeep" : effect.when.event === 'end-step' ? 'at the next end step' : 'at the next main phase'}.`);
      continue;
    }
    if (effect.kind === 'their-search') continue;   // done by ops.js as the spell resolves (it asks that player)
    // "… unless that player pays {1}": ops.js asked them before resolving; if they paid, skip what follows.
    if (effect.kind === 'may-pay') {
      // Paid (or not) as the stack object resolved, in ops.js.
      // "Sacrifice this creature unless you pay {2}": paying skips what follows instead.
      // Energy paid now, after any energy this ability gave first (ops.js checked there would be enough).
      if (effect.energy && bindings.mayPaid) {
        const c = game.players.find(p => p.playerId === controllerId); c.counters = c.counters || {};
        if (Number(c.counters.energy || 0) >= effect.energy) { c.counters.energy = Number(c.counters.energy || 0) - effect.energy; notes.push(`${c.displayName} pays ${effect.energy} energy.`); }
        else bindings.mayPaid = false;
      }
      if (effect.doEffects && bindings.mayPaid) for (let k = 0; k < Math.max(1, Number(effect.times || 1)); k++) notes.push(...applyEffectsUnsafe(game, controllerId, effect.doEffects, bindings));
      if (effect.invert ? bindings.mayPaid : !bindings.mayPaid) { bindings.skipEffects = effect.skip || 0; notes.push(effect.invert ? 'It was paid for.' : 'Nothing was paid.'); }
      continue;
    }
    if (effect.kind === 'unless-pays') {
      if (effect.b145Bdo) { if (!bindings.unlessPaid) { bindings.skipEffects = effect.skip || 0; notes.push('Nothing was paid.'); } else notes.push('It was paid for.'); continue; }   // b145B: "may pay … if they do" (Unifying Theory): the effect follows only when paid
      // Kept on the bindings: the stack resolves its effects one call at a time.
      if (bindings.unlessPaid) { notes.push(`${game.players.find(p => p.playerId === bindings[effect.payerBind])?.displayName || 'The player'} paid ${effect.cost}.`); bindings.skipEffects = effect.skip || 0; }
      continue;
    }
    if (bindings.skipEffects > 0) { bindings.skipEffects--; continue; }
    // Unforge: what the Equipment (or Aura) was attached to just before it was destroyed, kept for the rest of the ability.
    if (effect.kind === 'remember-host') {
      const hit = locateCardInGame(game, bindings[effect.bind]), host = hit?.card?.attachedTo && locateCardInGame(game, hit.card.attachedTo);
      bindings[effect.as] = host && host.zone === 'battlefield' && (effect.type !== 'creature' || /\bCreature\b/.test(definitionFor(game, host.card)?.typeLine || '')) ? host.card.instanceId : null;
      continue;
    }
    if (effect.kind === 'remember-controller') {
      const id = bindings[effect.bind];
      const hit = locateCardInGame(game, id), onStack = (game.stack || []).find(x => x.id === id);
      bindings[effect.as] = onStack?.controllerId || hit?.card?.controllerId || hit?.player?.playerId || null;
      continue;
    }
    if (effect.bind === '__lastMade') bindings.__lastMade = [...(bindings.lastCreated || [])].pop() || [...(bindings.lastMoved || [])].pop() || null;   // the permanent just made
    if (effect.forPlayerBind) {
      const pid = bindings[effect.forPlayerBind];
      if (pid && game.players.some(p => p.playerId === pid)) notes.push(...applyEffectsUnsafe(game, pid, [{ ...effect, forPlayerBind: null }], bindings));
      continue;
    }
    const amount = Math.max(0, resolveAmount(game, controllerId, effect.amount, bindings));
    if (effect.kind === 'prevent-combat') {
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
      const id = ['card', 'by-card', 'to-card'].includes(effect.scope) ? resolveBoundId(effect, bindings) : null;
      game.combatPrevention.push({ turn: game.turnNumber, scope: effect.scope, playerId: effect.scope === 'you' ? controllerId : null, cardId: id, ...(effect.limit != null ? { limit: effect.limit } : {}) });
      notes.push(effect.scope === 'all' ? 'All combat damage is prevented this turn.' : effect.scope === 'you' ? `Combat damage to ${controller.displayName} is prevented this turn.` : effect.scope === 'by-card' ? 'Combat damage that creature would deal is prevented this turn.' : effect.scope === 'to-card' ? 'Combat damage to that creature is prevented this turn.' : 'Combat damage to and from that creature is prevented this turn.');
      continue;
    }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b121A-') && applyB121A(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b121A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b122B-') && applyB122B(game, controllerId, effect, bindings, notes)) continue;   // b122B
    if (effect.kind === 'b114-permit') { applyPermitB114(game, controllerId, effect, bindings, notes); continue; }
    if (effect.kind === 'b114-exile-until') { applyExileUntilB114(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }
    if (effect.kind === 'b114-self-bottom') { applySelfBottomB114(game, bindings, notes, e => emit(bindings, e), effect); continue; }
    if (effect.kind === 'b114-move-counter') { applyMoveCounterB114(game, effect, bindings, notes, e => emit(bindings, e)); continue; }
    if (effect.kind === 'b114-gy-move') { applyGyMoveB114(game, controllerId, effect, notes, e => emit(bindings, e)); continue; }
    if (effect.kind === 'b114-blockers-pump') {
      const { ids } = blockersOfB114(game, bindings, 'self');
      for (const id of ids) { const h = locateCardInGame(game, id); if (h?.zone === 'battlefield') { h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; } }
      notes.push(`${ids.length} blocking creature${ids.length === 1 ? ' gets' : 's get'} ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness} until end of turn.`);
      for (const id of ids) checkLethal(game, id, notes, bindings);
      continue;
    }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b115B-')) { applyB115B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b115B
    if (effect.kind === 'b116B-role') { applyRoleB116B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b116B
    if (effect.kind === 'b116B-gy-return') { applyGyReturnB116B(game, controllerId, effect, notes, e => emit(bindings, e)); continue; }
    if (effect.kind === 'b116B-gy-exile') { applyGyExileB116B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b116C-')) { applyB116C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings)); continue; }   // b116C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b117A-')) { applyB117A(game, controllerId, effect, bindings, notes, (fx, who = controllerId) => notes.push(...applyEffectsUnsafe(game, who, fx, bindings))); continue; }   // b117A (a skipped effect never gets here: the generic skip above)
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b117B-')) { applyB117B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra) => applyEffectsUnsafe(game, controllerId, fx, Object.assign(bindings, extra))); continue; }   // b117B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b118A-')) { applyB118A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b118A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b118B-')) { applyB118B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b118B
    if (effect.kind === 'b118C-die-table') { applyDieTableB118C(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b118C
    if (effect.kind === 'b119A-opp-exile-hand') { applyOppExileHandB119A(game, controllerId, effect, notes, e => emit(bindings, e), bindings); continue; }   // b119A
    if (effect.kind === 'b119A-next-less') { applyNextLessB119A(game, controllerId, effect, notes); continue; }   // b119A
    if (effect.kind === 'b119A-hand-bottom') { applyHandBottomB119A(game, controllerId, effect, notes, e => emit(bindings, e), bindings); continue; }   // b119A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b119B-')) { applyB119B(game, controllerId, effect, bindings, notes); continue; }   // b119B
    if (effect.kind === 'b119C-saga-final') { applySagaFinalB119C(game, controllerId, bindings, notes, e => emit(bindings, e)); continue; }   // b119C
    if (effect.kind === 'b119C-haunt') { applyHauntB119C(game, controllerId, effect, bindings, notes); continue; }   // b119C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b120A-')) { applyB120A(game, controllerId, effect, bindings, notes); continue; }   // b120A
    if (effect.kind === 'b120B-sacrifice') { applySacrificeB120B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b120B
    if (effect.kind === 'b120B-life-half-start') { applyLifeHalfStartB120B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b120B
    if (effect.kind === 'b121B-attach-up-to') { applyAttachUpToB121B(game, controllerId, effect, bindings, notes, applyEffects); continue; }   // b121B
    if (effect.kind === 'b121B-bounce-tough') { applyBounceToughB121B(game, controllerId, effect, notes, e => emit(bindings, e)); continue; }   // b121B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b122A-') && effect.kind !== 'b122A-count') { applyB122A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b122A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b124A-')) { applyB124A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b124A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b123A-')) { applyB123A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b123A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b123B-')) { applyB123B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b123B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b123C-')) { applyB123C(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b123C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b124B-')) { applyB124B(game, controllerId, effect, bindings, notes); continue; }   // b124B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b125A-')) { applyB125A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings)); continue; }   // b125A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b128A-')) { applyB128A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings), (pid, fx, b) => { notes.push(...applyEffectsUnsafe(game, pid, fx, b)); }); continue; }   // b128A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b127A-')) { applyB127A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings)); continue; }   // b127A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b126A-')) { applyB126A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings)); continue; }   // b126A
    if (effect.kind === 'b128C-watch' && applyB128C(game, controllerId, effect, bindings, notes)) continue;   // b128C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b127C-') && applyB127C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)))) continue;   // b127C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b126C-')) { applyB126C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings)); continue; }   // b126C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b125C-')) { applyB125C(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b125C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b125B-')) { applyB125B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b125B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b126B-') && applyB126B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b126B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b127B-') && applyB127B(game, controllerId, effect, bindings, notes)) continue;   // b127B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b128B-') && applyB128B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b128B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b129A-') && applyB129A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings), (pid, fx, b) => { notes.push(...applyEffectsUnsafe(game, pid, fx, b)); })) continue;   // b129A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b129B-') && applyB129B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b129B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b129C-') && applyB129C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b129C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b130A-') && applyB130A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings), (pid, fx, b) => { notes.push(...applyEffectsUnsafe(game, pid, fx, b)); })) continue;   // b130A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b134B-') && applyB134B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b134B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b141B-') && applyB141B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b141B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b140B-') && applyB140B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b140B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b139B-') && applyB139B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b139B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b138B-') && applyB138B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, b) => applyEffectsUnsafe(game, controllerId, fx, b ? Object.assign(bindings, b) : bindings))) continue;   // b138B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b137C-') && applyB137C(game, controllerId, effect, bindings, notes)) continue;   // b137C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b140C-') && applyB140C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b140C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b139C-') && applyB139C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b139C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b138C-') && applyB138C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b138C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b137B-') && applyB137B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings), (pid, fx, b) => applyEffectsUnsafe(game, pid, fx, b || bindings))) continue;   // b137B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b136C-') && applyB136C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b136C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b136B-') && applyB136B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b136B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b135C-') && applyB135C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b135C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b134C-') && applyB134C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b134C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b142A-') && applyB142A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b142A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b141A-') && applyB141A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b141A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b140A-') && applyB140A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b140A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b143C-') && applyB143C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b143C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b144C-') && applyB144C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b144C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b142C-') && applyB142C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b142C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b141C-') && applyB141C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b141C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b139A-') && applyB139A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b139A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b138A-') && applyB138A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b138A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b137A-') && applyB137A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b137A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b136A-') && applyB136A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b136A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b135A-') && applyB135A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b135A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b135B-') && applyB135B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b135B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b134A-') && applyB134A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b134A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b133C-') && applyB133C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b133C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b132C-') && applyB132C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b132C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b131C-') && applyB131C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b131C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b130C-') && applyB130C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b130C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b132A-') && applyB132A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b132A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b133A-') && applyB133A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b133A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b131A-') && applyB131A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b131A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b131B-') && applyB131B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra) => applyEffectsUnsafe(game, controllerId, fx, extra ? Object.assign(bindings, extra) : bindings))) continue;   // b131B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b132B-') && applyB132B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra) => applyEffectsUnsafe(game, controllerId, fx, extra ? Object.assign(bindings, extra) : bindings))) continue;   // b132B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b133B-') && applyB133B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b133B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b144A-') && applyB144A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b144A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b143A-') && applyB143A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, pid) => applyEffectsUnsafe(game, pid || controllerId, fx, bindings))) continue;   // b143A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b145B-') && applyB145B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b145B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b144B-') && applyB144B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b144B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b143B-') && applyB143B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b143B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b142B-') && applyB142B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b142B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b149A-') && applyB149A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, pid) => applyEffectsUnsafe(game, pid || controllerId, fx, bindings))) continue;   // b149A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b148A-') && applyB148A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, pid) => applyEffectsUnsafe(game, pid || controllerId, fx, bindings))) continue;   // b148A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b147B-') && applyB147B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, pid) => applyEffectsUnsafe(game, pid || controllerId, fx, bindings))) continue;   // b147B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b146B-') && applyB146B(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b146B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b145A-') && applyB145A(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b145A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b146A-') && applyB146A(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b146A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b147A-') && applyB147A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, who = controllerId) => notes.push(...applyEffectsUnsafe(game, who, fx, bindings)))) continue;   // b147A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b145C-') && applyB145C(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b145C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b148B-') && applyB148B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b148B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b147C-') && applyB147C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b147C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b146C-') && applyB146C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, pid) => applyEffectsUnsafe(game, pid || controllerId, fx, bindings))) continue;   // b146C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b148C-') && applyB148C(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b148C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b149B-') && applyB149B(game, controllerId, effect, bindings, notes)) continue;   // b149B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b150C-') && applyB150C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b150C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b153A-') && applyB153A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b153A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b152A-') && applyB152A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b152A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b154A-') && applyB154A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b154A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b154B-') && applyB154B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b154B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b155B-') && applyB155B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b155B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b153C-') && applyB153C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b153C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b154C-') && applyB154C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b154C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b155A-') && applyB155A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b155A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b156C-') && applyB156C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b156C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b157C-') && applyB157C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b157C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b159B-') && applyB159B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b159B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b158B-') && applyB158B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b158B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b155C-') && applyB155C(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b155C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b156A-') && applyB156A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b156A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b156B-') && applyB156B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b156B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b158A-') && applyB158A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b158A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b157A-') && applyB157A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b157A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b157B-') && applyB157B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b157B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b152C-') && applyB152C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b152C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b151C-') && applyB151C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b151C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b149C-') && applyB149C(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b149C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b151A-') && applyB151A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b151A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b150A-') && applyB150A(game, controllerId, effect, bindings, notes)) continue;   // b150A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b150B-') && applyB150B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b150B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b152B-') && applyB152B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b152B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b151B-') && applyB151B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b151B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b158C-') && applyB158C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b158C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b159A-') && applyB159A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b159A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b159C-') && applyB159C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b159C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b160A-') && applyB160A(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b160A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b160B-') && applyB160B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b160B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b161A-') && applyB161A(game, controllerId, effect, bindings, notes, e => emit(bindings, e))) continue;   // b161A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b160C-') && applyB160C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b160C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b161B-') && applyB161B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b161B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b161C-') && applyB161C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b161C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b162A-') && applyB162A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b162A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b162B-') && applyB162B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)))) continue;   // b162B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b163B-') && applyB163B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)))) continue;   // b163B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b162C-') && applyB162C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b162C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b163A-') && applyB163A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b163A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b164A-') && applyB164A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b164A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b163C-') && applyB163C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b163C
    // batch 54 review: "… target X and all other Ys [that player controls] with the same name as that X" (Maelstrom Pulse, Sever the Bloodline,
    // Deputy of Detention, Banishment): the same instruction for every other permanent with that name.
    if (effect.kind === 'b54r-same-name') {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That permanent is no longer on the battlefield.'); continue; }
      const name = definitionFor(game, hit.card)?.name, tc = hit.player?.playerId ?? (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === id))?.playerId;
      const others = [];
      for (const p of game.players || []) {
        if (effect.who === 'same' && p.playerId !== tc) continue;
        if (effect.who === 'opponents' && p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          if (c.instanceId === id || !name || definitionFor(game, c)?.name !== name) continue;
          const tl = String(definitionFor(game, c)?.typeLine || '');
          if (effect.noun === 'creature' && !/\bCreature\b/.test(tl)) continue;
          if (effect.noun === 'land' && !/\bLand\b/.test(tl)) continue;
          if (effect.noun === 'artifact' && !/\bArtifact\b/.test(tl)) continue;
          if (effect.noun === 'enchantment' && !/\bEnchantment\b/.test(tl)) continue;
          if (effect.nonland && /\bLand\b/.test(tl)) continue;
          others.push(c.instanceId);
        }
      }
      for (const x of [id, ...others]) { const { bind: _b, ...inner } = effect.inner; notes.push(...applyEffectsUnsafe(game, controllerId, [{ ...inner, targetId: x }], bindings)); }
      continue;
    }
    if (effect.kind === 'b54r-same-name-gy') {   // batch 54 review: Echoing Return, Rat King: the target card and every other card with its name in that graveyard
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in the graveyard.'); continue; }
      const name = definitionFor(game, hit.card)?.name, owner = (game.players || []).find(p => (p.deck?.graveyard || []).some(c => c.instanceId === id));
      const ids = [id, ...((owner?.deck?.graveyard || []).filter(c => c.instanceId !== id && name && definitionFor(game, c)?.name === name).map(c => c.instanceId))];
      for (const x of ids) { const { bind: _b, ...inner } = effect.inner; notes.push(...applyEffectsUnsafe(game, controllerId, [{ ...inner, targetId: x }], bindings)); }
      continue;
    }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b164B-') && applyB164B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b164B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b166B-') && applyB166B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b166B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b167A-') && applyB167A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b167A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b166A-') && applyB166A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b166A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b165B-') && applyB165B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b165B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b164C-') && applyB164C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b164C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b167B-') && applyB167B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b167B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b169A-') && applyB169A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b169A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b168A-') && applyB168A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b168A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b167C-') && applyB167C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b167C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b168C-') && applyB168C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b168C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b170B-') && applyB170B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b170B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b169C-') && applyB169C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b169C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b170C-') && applyB170C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b170C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b171C-') && applyB171C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b171C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b173C-') && applyB173C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b173C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b174C-') && applyB174C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b174C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b175C-') && applyB175C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b175C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b176C-') && applyB176C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b176C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b177C-') && applyB177C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b177C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b172B-') && applyB172B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b172B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b171B-') && applyB171B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b171B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b170A-') && applyB170A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b170A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b171A-') && applyB171A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b171A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b174B-') && applyB174B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b174B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b173B-') && applyB173B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b173B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b172A-') && applyB172A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b172A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b173A-') && applyB173A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b173A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b175A-') && applyB175A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b175A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b174A-') && applyB174A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b174A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b176B-') && applyB176B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b176B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b177B-') && applyB177B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b177B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b175B-') && applyB175B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b175B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b179C-') && applyB179C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b179C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b178C-') && applyB178C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b178C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b178B-') && applyB178B(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b178B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b180C-') && applyB180C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e))) continue;   // b180C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b178A-') && applyB178A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b178A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b179A-') && applyB179A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b179A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b177A-') && applyB177A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b177A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b176A-') && applyB176A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b176A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b166C-') && applyB166C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e))) continue;   // b166C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b201B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB201B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b201B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b202B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB202B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b202B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b179B-') && applyB179B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => applyEffectsUnsafe(game, controllerId, fx, bindings))) continue;   // b179B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b180A-') && !(bindings.skipEffects > 0) && applyB180A(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), ev => emit(bindings, ev))) continue;   // b180A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b180B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB180B(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b180B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b181A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB181A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b181A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b181B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB181B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b181B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b182C-') && applyB182C(game, controllerId, effect, bindings, notes, (fx, extra) => applyEffectsUnsafe(game, controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e))) continue;   // b182C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b181C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB181C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b181C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b183A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB183A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b183A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b182A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB182A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b182A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b182B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB182B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b182B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b183B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB183B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b183B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b184B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB184B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b184B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b183C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB183C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b183C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b184A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB184A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b184A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b185A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB185A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b185A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b186A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB186A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b186A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b184C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB184C(game, controllerId, effect, bindings, notes, fx => applyEffectsUnsafe(game, controllerId, fx, bindings), e => emit(bindings, e)); continue; }   // b184C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b185B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB185B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b185B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b186C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB186C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b186C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b187A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB187A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b187A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b188A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB188A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b188A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b185C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB185C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b185C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b187B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB187B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b187B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b186B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB186B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b186B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b187C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB187C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b187C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b188B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB188B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b188B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b188C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB188C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b188C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b189A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB189A(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b189A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b189B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB189B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b189B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b189C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB189C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b189C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b190A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB190A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b190A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b190B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB190B(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b190B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b190C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB190C(game, controllerId, effect, bindings, notes, (fx, extra, who) => applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings), e => emit(bindings, e)); continue; }   // b190C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b191A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB191A(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)), ev => emit(bindings, ev)); continue; }   // b191A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b191B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB191B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b191B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b192C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB192C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b192C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b191C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB191C(game, controllerId, effect, bindings, notes, (fx, extra) => notes.push(...applyEffectsUnsafe(game, controllerId, fx, extra ? { ...bindings, ...extra } : bindings)), e => emit(bindings, e)); continue; }   // b191C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b192A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB192A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b192A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b192B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB192B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b192B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b193A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB193A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b193A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b194A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB194A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b194A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b193B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB193B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b193B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b193C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB193C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b193C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b194B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB194B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b194B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b196B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB196B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b196B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b195B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB195B(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b195B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b194C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB194C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b194C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b195A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB195A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b195A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b198A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB198A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b198A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b197A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB197A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b197A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b196A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB196A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b196A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b195C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB195C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b195C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b197C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB197C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b197C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b196C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB196C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b196C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b197B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB197B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b197B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b198B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB198B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b198B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b199A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB199A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b199A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b202A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB202A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b202A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b199B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB199B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b199B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b200A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB200A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b200A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b200B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB200B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b200B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b201A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB201A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b201A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b202C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB202C(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b202C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b203A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB203A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b203A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b203B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB203B(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b203B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b203C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else { const run = (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)); run.emit = e => emit(bindings, e); run.power = c => effectivePower(c, definitionFor(game, c), game); applyB203C(game, controllerId, effect, bindings, notes, run); } continue; }   // b203C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b205A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB205A(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b205A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b204A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB204A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b204A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b206B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB206B(game, controllerId, effect, bindings, notes, fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b206B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b205B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB205B(game, controllerId, effect, bindings, notes, (fx, extra) => notes.push(...applyEffectsUnsafe(game, controllerId, fx, extra ? Object.assign({ ...bindings }, extra) : bindings)), ev => emit(bindings, ev)); continue; }   // b205B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b204B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB204B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b204B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b206A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB206A(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b206A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b206C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB206C(game, controllerId, effect, bindings, notes, (fx, extra) => notes.push(...applyEffectsUnsafe(game, controllerId, fx, extra ? { ...bindings, ...extra } : bindings))); continue; }   // b206C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b207A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB207A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b207A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b207B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB207B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra) => notes.push(...applyEffectsUnsafe(game, controllerId, fx, extra ? { ...bindings, ...extra } : bindings))); continue; }   // b207B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b211C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB211C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b211C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b212B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB212B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? { ...bindings, ...extra } : bindings)), e => emit(bindings, e)); continue; }   // b212B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b213A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB213A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b213A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b212C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB212C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b212C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b213B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB213B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? { ...bindings, ...extra } : bindings)), e => emit(bindings, e)); continue; }   // b213B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b214B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB214B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b214B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b215C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB215C(game, controllerId, effect, bindings, notes, e => emit(bindings, e)); continue; }   // b215C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b213C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB213C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b213C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b214A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB214A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b214A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b215B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB215B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b215B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b214C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB214C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b214C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b215A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB215A(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b215A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b216B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB216B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b216B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b217A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB217A(game, controllerId, effect, bindings, notes, (fx, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, bindings)), e => emit(bindings, e)); continue; }   // b217A
    if (effect.kind === 'b114-random-return') { applyRandomReturnB114(game, controllerId, effect, notes, e => emit(bindings, e)); continue; }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b217B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB217B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b217B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b216C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB216C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b216C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b217C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB217C(game, controllerId, effect, bindings, notes, (fx, extra) => notes.push(...applyEffectsUnsafe(game, controllerId, fx, Object.assign(bindings, extra)))); continue; }   // b217C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b199C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB199C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b199C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b207C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB207C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b207C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b210A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB210A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings))); continue; }   // b210A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b209B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB209B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), fx => notes.push(...applyEffectsUnsafe(game, controllerId, fx, bindings))); continue; }   // b209B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b208A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB208A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings))); continue; }   // b208A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b209A-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB209A(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings))); continue; }   // b208A
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b208B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB208B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b208B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b209C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB209C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b209C
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b210B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB210B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b210B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b211B-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB211B(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b211B
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b200C-')) { if (bindings.skipEffects > 0) bindings.skipEffects--; else applyB200C(game, controllerId, effect, bindings, notes, (fx, extra, who) => notes.push(...applyEffectsUnsafe(game, who || controllerId, fx, extra ? Object.assign(bindings, extra) : bindings)), e => emit(bindings, e)); continue; }   // b200C
    if (effect.kind === 'b204C-volley') {   // b204C: each creature you control is the source of its own damage
      const source = bindings.sourceId;
      for (const c of [...(game.players.find(p => p.playerId === controllerId)?.deck?.battlefield || [])]) {
        if (c.phasedOut || !/\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) continue;
        bindings.sourceId = c.instanceId;
        notes.push(...applyEffectsUnsafe(game, controllerId, [{ kind: 'damage', amount: effect.amount, bind: effect.bind }], bindings));
      }
      bindings.sourceId = source; continue;
    }
    if (effect.kind === 'b204C-solve') { applySolveB204C(game, controllerId, bindings, notes); continue; }   // b204C
    if (effect.kind === 'b198C-tax') { applyTaxB198C(game, controllerId, effect, bindings, notes); continue; }
    if (effect.kind === 'b198C-treasures') { const n = treasureCountB198C(game, controllerId); if (n) notes.push(...applyEffectsUnsafe(game, controllerId, [{ ...effect.token, amount: n }], bindings)); else notes.push('No opponent controls a creature with power 4 or greater: no Treasures.'); continue; }
    if (typeof effect.kind === 'string' && effect.kind.startsWith('b153B-') && applyB153B(game, controllerId, effect, bindings, notes, e => emit(bindings, e), (fx, who = controllerId) => notes.push(...applyEffectsUnsafe(game, who, fx, bindings)))) continue;   // b153B
    if (effect.kind === 'b114-return-attached') { applyReturnAttachedB114(game, controllerId, bindings, notes, e => emit(bindings, e)); continue; }
    if (effect.kind === 'b114-rest-bottom') { applyRestBottomB114(game, controllerId, bindings, notes); continue; }
    if (effect.kind === 'return-self-hand') {
      let hit = locateCardInGame(game, bindings.sourceId);
      // Phase 14 (b114): "return it to its owner's hand" said by a permanent about the creature that just died (Koll), or about itself on
      // the battlefield (Mana Bloom, Cactuar). "Return this card from your graveyard" (fromGraveyard) still needs the graveyard.
      if (effect.it && bindings.eventCard && bindings.eventCard !== bindings.sourceId) {   // "it" is the trigger's card
        const ev = locateCardInGame(game, bindings.eventCard);
        if (ev?.zone === 'graveyard' || ev?.zone === 'battlefield') hit = ev;
      }
      if (!effect.fromGraveyard && hit?.zone === 'battlefield') {
        rememberLast(game, bindings, hit, definitionFor(game, hit.card));
        moveCard(game, hit.card.instanceId, 'hand', { onEvent: e => emit(bindings, e) });
        notes.push(`${cardName(game, hit.card)} returns to its owner's hand.`);
        continue;
      }
      if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); continue; }
      moveCard(game, hit.card.instanceId, 'hand', { onEvent: e => emit(bindings, e) });
      notes.push(`${cardName(game, hit.card)} returns to its owner's hand.`);
      continue;
    }
    if (effect.kind === 'no-max-hand-size') { controller.noMaxHandSize = true; notes.push(`${controller.displayName} has no maximum hand size.`); continue; }
    if (effect.kind === 'cast-lock') {
      game.castLocks = (game.castLocks || []).filter(x => x.turn === game.turnNumber);
      game.castLocks.push({ turn: game.turnNumber, playerIds: game.players.filter(p => p.playerId !== controllerId).map(p => p.playerId), noncreature: !!effect.noncreature, source: cardName(game, locateCardInGame(game, bindings.sourceId)?.card) });
      notes.push(`Opponents can't cast ${effect.noncreature ? 'noncreature ' : ''}spells this turn.`);
      continue;
    }
    if (effect.kind === 'flash-permission') {
      controller.temporaryPermissions = controller.temporaryPermissions || [];
      controller.temporaryPermissions.push({ kind: 'flash', expires: 'cleanup' });
      notes.push(`${controller.displayName} may cast spells as though they had flash this turn.`);
      continue;
    }
    if (effect.kind === 'next-uncounterable' || effect.kind === 'uncounterable-turn') {
      controller.temporaryPermissions = controller.temporaryPermissions || [];
      controller.temporaryPermissions.push({ kind: effect.kind, expires: 'cleanup' });
      notes.push(effect.kind === 'next-uncounterable' ? 'The next spell cast this turn can\u2019t be countered.' : 'Spells you control can\u2019t be countered this turn.');
      continue;
    }
    if (effect.kind === 'commander-to-hand') {
      const cmd = controller.deck.commandZone || [];
      if (!cmd.length) { notes.push('Your commander is not in the command zone.'); continue; }
      const c = cmd.length === 1 ? cmd[0] : cmd[0];
      moveCard(game, c.instanceId, 'hand', { onEvent: e => emit(bindings, e) });
      notes.push(`${cardName(game, c)} is put into ${controller.displayName}'s hand.`);
      continue;
    }
    if (effect.kind === 'set-x') { bindings.X = Math.max(0, resolveAmount(game, controllerId, effect.amount, bindings)); continue; }
    if (effect.kind === 'goad-each') {
      let n = 0;
      for (const p of game.players.filter(x => x.playerId !== controllerId && !x.eliminated && (!effect.playerBind || x.playerId === bindings[effect.playerBind])))
        for (const c of p.deck?.battlefield || [])
          if (cardMatchesFilter(game, c, 'creature')) { c.temporaryEffects = c.temporaryEffects || []; c.temporaryEffects.push({ kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` }); n++; }
      // and the creatures they get before then (goadersOf)
      if (!effect.playerBind) game.goadEach = [...(game.goadEach || []).filter(g => g.by !== controllerId), { by: controllerId }];   // b114: "goad each creature that player controls" is the creatures there now
      notes.push(`${n} creature${n === 1 ? ' is' : 's are'} goaded.`);
      continue;
    }
    if (effect.kind === 'double-counter-each') {
      let n = 0;
      for (const c of controller.deck?.battlefield || [])
        if (cardMatchesFilter(game, c, effect.filter || 'creature') && Number(c.counters?.[effect.counter] || 0) > 0) { addCounter(c, effect.counter, Number(c.counters[effect.counter])); n++; }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} double their ${effect.counter} counters.`);
      continue;
    }
    if (effect.kind === 'double-pt-each') {
      // "Double the power and toughness": each creature gets +X/+Y where X and Y are its power and toughness now.
      let n = 0;
      for (const c of controller.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (!isCreature(d)) continue;
        c.temporaryEffects = c.temporaryEffects || [];
        c.temporaryEffects.push({ kind: 'pt', power: Number(effectivePower(c, d, game) || 0), toughness: Number(effectiveToughness(c, d, game) || 0), expires: effect.expires || 'cleanup' });
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} double their power and toughness.`);
      continue;
    }
    if (effect.kind === 'return-self-graveyard') {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== (effect.fromExile ? 'exile' : 'graveyard')) { notes.push(`The card is no longer in ${effect.fromExile ? 'exile' : 'the graveyard'}.`); continue; }   // batch 15 review: fromExile, "exile Sorin, then return him … transformed"
      if (effect.transformed && (game.cardDefinitions?.[hit.card.definitionId]?.cardFaces || []).length > 1) hit.card.activeFaceIndex = 1;
      moveCard(game, hit.card.instanceId, 'battlefield', { controllerId: hit.card.ownerId, tapped: !!effect.tapped, onEvent: e => emit(bindings, effect.transformed && e.type === 'enters-battlefield' ? { ...e, transformed: true } /* b125C: "enters transformed" */ : e) });
      if (effect.withCounter) { const back = locateCardInGame(game, hit.card.instanceId)?.card; if (back) back.counters = { ...(back.counters || {}), [effect.withCounter]: Number(back.counters?.[effect.withCounter] || 0) + 1 }; }
      notes.push(`${cardName(game, hit.card)} returns to the battlefield${effect.tapped ? ' tapped' : ''}${effect.transformed ? ' transformed' : ''}${effect.withCounter ? ` with a ${effect.withCounter} counter` : ''}.`);
      continue;
    }
    if (effect.kind === 'counter-many') {
      const ids = [].concat(bindings[effect.bind] || []);
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        addCounter(hit.card, effect.counter || '+1/+1', counterCount(game, hit.card.controllerId, effect.counter || '+1/+1', amount, { creature: isCreature(definitionFor(game, hit.card)) }));
        emit(bindings, { type: 'counter-added', targetId: id, controllerId: hit.card.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: effect.counter || '+1/+1', amount });
        notes.push(`${cardName(game, hit.card)} gets ${amount} ${effect.counter} counter${amount === 1 ? '' : 's'}.`);
      }
      if (!ids.length) notes.push('No targets were chosen.');
      continue;
    }
    if (effect.kind === 'exile-many' || effect.kind === 'destroy-many') {
      const ids = [].concat(bindings[effect.bind] || []);
      bindings.lastMoved = [...ids]; bindings.lastCreated = [];   // "Return those cards …" (Eerie Interlude)
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || (hit.zone !== 'battlefield' && !(effect.kind === 'exile-many' && hit.zone === 'graveyard'))) continue;   // batch 10 review: "Exile four target cards from a single graveyard" (Pestilent Cauldron)
        const d = definitionFor(game, hit.card), n = cardName(game, hit.card);
        if (effect.kind === 'destroy-many' && isIndestructible(hit.card, d, game)) { notes.push(`${n} is indestructible.`); continue; }
        if (effect.kind === 'destroy-many' && regenerates(game, hit.card, notes, !!effect.noRegen)) continue;
        const was = { id, controllerId: hit.card.controllerId || hit.player?.playerId, definitionId: hit.card.definitionId, typeLine: definitionFor(game, hit.card)?.typeLine || '', token: !!hit.card.token };
        moveCard(game, id, effect.kind === 'exile-many' ? 'exile' : 'graveyard', { onEvent: e => emit(bindings, e) });
        bindings.movedThisWayCards = [...(bindings.movedThisWayCards || []), was];   // "for each creature exiled this way, its controller …"
        notes.push(`${n} ${effect.kind === 'exile-many' ? 'is exiled' : 'is destroyed'}.`);
      }
      bindings.movedThisWay = (bindings.movedThisWayCards || []).length;
      if (!ids.length) notes.push('No targets were chosen.');
      continue;
    }
    if (effect.optional && bindings[effect.optionalBind] === false) {
      notes.push(`${effect.label || 'Optional effect'} was declined.`);
      continue;
    }
    if (effect.kind === 'draw') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        let moved = 0;
        for (let i = 0; i < amount; i++) {
          if (playersCantDraw(game)) { notes.push(`${p.displayName} can't draw cards.`); break; }   // b155C: Maralen of the Mornsong
          // Dredge: the player chose (before it resolved) to mill and return a dredge card instead of this draw.
          const plan = bindings.dredgePlan?.[p.playerId];
          const pick = plan?.length ? plan.shift() : null;
          const dc = pick && p.deck.graveyard.find(c => c.instanceId === pick.id);
          if (dc && p.deck.remainingLibrary.length >= pick.n) {
            for (let k = 0; k < pick.n; k++) { const m = p.deck.remainingLibrary.shift(); m.zone = 'graveyard'; p.deck.graveyard.push(m); emit(bindings, { type: 'mill', playerId: p.playerId, sourceId: m.instanceId, definitionId: m.definitionId, amount: 1 }); }
            p.deck.graveyard.splice(p.deck.graveyard.indexOf(dc), 1); dc.zone = 'hand'; p.deck.hand.push(dc); game.leftGraveyard = { ...(game.leftGraveyard || {}), [p.playerId]: game.turnNumber };
            notes.push(`${p.displayName} dredges ${cardName(game, dc)} (mills ${pick.n}) instead of drawing.`);
            continue;
          }
          if (takeDrawReplaceB149A(game, p.playerId, (fx, cid, src) => applyEffectsUnsafe(game, cid || controllerId, fx, { sourceId: src }), notes)) continue;   // b149A: Words of Wilding … (the next draw this turn is replaced)
          const card = p.deck.remainingLibrary.shift();
          if (!card) {
            p.counters = p.counters || {};
            p.counters.failedDraws = Number(p.counters.failedDraws || 0) + 1;
            emit(bindings, { type: 'failed-draw', playerId: p.playerId });
            break;
          }
          card.zone = 'hand';
          card.drawnTurn = game.turnNumber;
          p.deck.hand.push(card);
          moved++;
          emit(bindings, { type: 'draw', playerId: p.playerId, sourceId: card.instanceId, definitionId: card.definitionId, drawNumberThisTurn: Number(p.counters?.cardsDrawnThisTurn || 0) + 1, isFirstNormalDrawStepDraw: game.phase === 'draw' && Number(p.counters?.cardsDrawnThisTurn || 0) === 0 });
          p.counters = p.counters || {};
          p.counters.cardsDrawnThisTurn = Number(p.counters.cardsDrawnThisTurn || 0) + 1;
        }
        notes.push(`${p.displayName} draws ${moved} card${moved === 1 ? '' : 's'}.`);
        bindings.drawnThisWay = moved;   // "the number of cards drawn this way" (Rise of the Deathbringer)
      }
      continue;
    }
    if (effect.kind === 'discard-hand') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        const count = p.deck.hand.length;
        bindings[effect.countBind || 'thatMany'] = count;
        bindings.discardedThisWay = Number(bindings.discardedThisWay || 0) + count;   // "the number of cards discarded this way"
        while (p.deck.hand.length) {
          const c = p.deck.hand.shift();
          bindings.discardedCards = [...(bindings.discardedCards || []), c.instanceId];
          c.zone = 'graveyard';
          p.deck.graveyard.push(c);
          emit(bindings, { type: 'discard', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: definitionFor(game, c)?.typeLine || '' });
        }
        notes.push(`${p.displayName} discards ${count} card${count === 1 ? '' : 's'}.`);
      }
      continue;
    }
    if (effect.kind === 'discard') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        let raw = effect.cardIds || bindings[effect.cardsBind] || [];
        let ids = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? (raw[p.playerId] || []) : raw;
        if (!Array.isArray(ids))
          ids = [ids];
        const need = Math.min(amount, p.deck.hand.length);
        if (effect.requireDone && need < amount) bindings.__notDone = true;   // "If you do": nothing (or too little) to discard
        if (ids.length < need)
          throw new Error(`${p.displayName} must choose ${need} card${need === 1 ? '' : 's'} to discard.`);
        for (const id of ids.slice(0, need)) {
          const i = p.deck.hand.findIndex(c => c.instanceId === id);
          if (i < 0)
            throw new Error('A selected discard card is no longer in that player’s hand.');
          const [c] = p.deck.hand.splice(i, 1);
          c.zone = 'graveyard';
          p.deck.graveyard.push(c);
          bindings.discardedCards = [...(bindings.discardedCards || []), c.instanceId];   // "the discarded card's mana value", "a nonland card this way"
          emit(bindings, { type: 'discard', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, typeLine: definitionFor(game, c)?.typeLine || '' });
        }
        notes.push(`${p.displayName} discards ${need} card${need === 1 ? '' : 's'}.`);
        bindings.discardedThisWay = Number(bindings.discardedThisWay || 0) + need;   // "draw a card for each card discarded this way"
      }
      continue;
    }
    if (effect.kind === 'mill') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        let moved = 0;
        for (let i = 0; i < amount; i++) {
          const c = p.deck.remainingLibrary.shift();
          if (!c)
            break;
          c.zone = 'graveyard';
          p.deck.graveyard.push(c);
          moved++;
          emit(bindings, { type: 'mill', playerId: p.playerId, sourceId: c.instanceId, definitionId: c.definitionId, amount: 1 });
        }
        notes.push(`${p.displayName} mills ${moved} card${moved === 1 ? '' : 's'}.`);
      }
      continue;
    }
    if (effect.kind === 'life') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        if (lifeFixed(game, p)) { notes.push(`${p.displayName}'s life total can't change.`); continue; }   // Teferi's Protection
        const delta = Number(effect.deltaSign || 1) >= 0 ? lifeGainAmount(game, p.playerId, amount) : -amount;
        const before = Number(p.life || 0);
        p.life = Math.max(0, before + delta);
        const actual = p.life - before;
        notes.push(`${p.displayName} ${actual >= 0 ? 'gains' : 'loses'} ${Math.abs(actual)} life.`);
        if (actual < 0) bindings.lifeLostThisWay = Number(bindings.lifeLostThisWay || 0) - actual;   // "life equal to the life lost this way"
        emit(bindings, { type: actual >= 0 ? 'life-gained' : 'life-lost', playerId: p.playerId, amount: Math.abs(actual), sourceId: bindings.sourceId || null, controllerId });
      }
      continue;
    }
    if (effect.kind === 'set-life') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.bind]);
      for (const p of players) {
        const before = Number(p.life || 0);
        p.life = amount;
        const delta = p.life - before;
        emit(bindings, { type: delta >= 0 ? 'life-gained' : 'life-lost', playerId: p.playerId, amount: Math.abs(delta), sourceId: bindings.sourceId || null, controllerId });
        notes.push(`${p.displayName}'s life total becomes ${amount}.`);
      }
      continue;
    }
    if (effect.kind === 'damage') {
      const targetId = effect.toController ? controllerId : resolveBoundId(effect, bindings);
      if (!targetId)
        throw new Error('A damage target was not chosen.');
      const victimCard = locateCardInGame(game, targetId);
      let boosted = damageAmount(game, { sourceControllerId: controllerId, colors: sourceColors(game, bindings), targetPlayerId: game.players.some(x => x.playerId === targetId) ? targetId : null, targetControllerId: victimCard?.card?.controllerId || null }, amount);
      // "Excess damage is dealt to that creature's controller instead" (Flame Spill; CR 120.4a: what is beyond lethal damage, counting damage already marked)
      let excessAmt = 0, excessTo = null;
      if (effect.excessTo && victimCard?.zone === 'battlefield' && /\bCreature\b/.test(definitionFor(game, victimCard.card)?.typeLine || '')) {
        const lethal = Math.max(0, effectiveToughness(victimCard.card, definitionFor(game, victimCard.card), game) - Number(victimCard.card.damageMarked || 0));
        excessAmt = Math.max(0, boosted - lethal); boosted -= excessAmt; excessTo = victimCard.card.controllerId || victimCard.player?.playerId || null;
      }
      const dealt = preventDamage(game, targetId, boosted, bindings.sourceId);
      bindings.damageDealt = dealt;   // "You gain life equal to the damage dealt this way" (Corrupt)
      const prevented = boosted - dealt;
      const p = game.players.find(x => x.playerId === targetId);
      if (p) {
        if (!lifeFixed(game, p)) p.life = Math.max(0, Number(p.life || 0) - dealt);
        notes.push(`${effect.sourceName || 'Effect'} deals ${dealt} damage to ${p.displayName}${prevented ? ` (${prevented} prevented)` : ''}.`);
        if (dealt)
          emit(bindings, { type: 'damage-player', playerId: p.playerId, amount: dealt, sourceId: bindings.sourceId || effect.sourceId || null, controllerId, combat: false });
        continue;
      }
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The damage target is no longer legal.');
      const hitDef = definitionFor(game, hit.card);   // b114: what was lethal before this damage, for "excess damage ... this way"
      const lethalBefore = /\bCreature\b/.test(hitDef?.typeLine || '') ? Math.max(0, effectiveToughness(hit.card, hitDef, game) - Number(hit.card.damageMarked || 0)) : /\bPlaneswalker\b/.test(hitDef?.typeLine || '') ? Math.max(0, Number(hit.card.counters?.loyalty || 0)) : null;
      markDamage(game, hit.card, dealt);
      if (effect.exileIfDies) hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'exile-if-dies', expires: 'cleanup' }];
      notes.push(`${effect.sourceName || 'Effect'} deals ${dealt} damage to ${cardName(game, hit.card)}${prevented ? ` (${prevented} prevented)` : ''}.`);
      if (dealt)
        emit(bindings, { type: 'damage-permanent', targetId, amount: dealt, sourceId: bindings.sourceId || effect.sourceId || null, controllerId, ...(lethalBefore != null ? { lethal: lethalBefore } : {}) });
      if (excessAmt > 0 && excessTo) {
        const ep = game.players.find(x => x.playerId === excessTo), d2 = ep ? preventDamage(game, excessTo, excessAmt, bindings.sourceId) : 0;
        if (ep && d2) {
          if (!lifeFixed(game, ep)) ep.life = Math.max(0, Number(ep.life || 0) - d2);
          notes.push(`The excess ${d2} damage is dealt to ${ep.displayName}.`);
          emit(bindings, { type: 'damage-player', playerId: ep.playerId, amount: d2, sourceId: bindings.sourceId || effect.sourceId || null, controllerId, combat: false });
        }
      }
      checkLethal(game, targetId, notes, bindings);
      continue;
    }
    if (effect.kind === 'return-self') {
      // Undying / persist: the card returns from the graveyard with a counter.
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || !(effect.from || ['graveyard']).includes(hit.zone)) {
        notes.push(`The card is no longer in the ${(effect.from || ['graveyard']).join(' or ')}, so it does not return.`);
        continue;
      }
      const moved = moveCard(game, hit.card.instanceId, 'battlefield', { controllerId: hit.card.ownerId, onEvent: e => emit(bindings, e) });
      if (effect.tapped) moved.card.tapped = true;   // earthbend: it returns tapped
      if (effect.counter) {
        moved.card.counters = moved.card.counters || {};
        moved.card.counters[effect.counter] = Number(moved.card.counters[effect.counter] || 0) + 1;
      }
      notes.push(`${cardName(game, moved.card)} returns to the battlefield${effect.tapped ? ' tapped' : ''}${effect.counter ? ` with a ${effect.counter} counter` : ''}.`);
      continue;
    }
    if (effect.kind === 'designation') {
      for (const p of game.players)
        p.statuses = (p.statuses || []).filter(x => x.toLowerCase() !== effect.status.toLowerCase());
      controller.statuses = [...(controller.statuses || []), effect.status];
      notes.push(`${controller.displayName} becomes ${effect.status === 'Monarch' ? 'the monarch' : effect.status}.`);
      if (effect.status === 'Monarch') emit(bindings, { type: 'becomes-monarch', playerId: controllerId, controllerId });   // b116C
      // Palace Jailer: "until an opponent becomes the monarch" — what it exiled comes back when someone else takes the crown.
      if (effect.status === 'Monarch' && (game.monarchExiles || []).length) {
        const keep = [];
        for (const x of game.monarchExiles) {
          if (x.jailerId === controllerId) { keep.push(x); continue; }
          const hit = locateCardInGame(game, x.cardId);
          if (hit && hit.zone === 'exile') { const moved = moveCard(game, x.cardId, 'battlefield', { controllerId: hit.card.ownerId, onEvent: e => emit(bindings, e) }); notes.push(`${cardName(game, moved.card)} returns to the battlefield.`); }
        }
        game.monarchExiles = keep;
      }
      continue;
    }
    if (effect.kind === 'goad') {
      const hit = locateCardInGame(game, resolveBoundId(effect, bindings));
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The goad target is no longer on the battlefield.');
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'goad', by: controllerId, expires: `turn-start:${controllerId}` });
      notes.push(`${cardName(game, hit.card)} is goaded.`);
      continue;
    }
    if (effect.kind === 'transform') {
      const hit = locateCardInGame(game, resolveBoundId(effect, bindings));
      const base = hit ? game.cardDefinitions?.[hit.card.definitionId] : null;
      // batch 27 review: an Incubator token has no card faces; "{2}: Transform this artifact" makes it the 0/0 Phyrexian artifact creature
      // (its +1/+1 counters stay). Transforming it again does nothing.
      if (hit && hit.zone === 'battlefield' && hit.card.token && /\bIncubator\b/.test(base?.typeLine || '') && (base?.cardFaces || []).length < 2) {
        if (!hit.card.incubatorTransformed) {
          hit.card.incubatorTransformed = true;
          applyEffectsUnsafe(game, controllerId, [{ kind: 'animate', bind: '__incB137', power: '0', toughness: '0', addTypes: ['Creature'], subtypes: ['Phyrexian'], replaceSubtypes: true, keywords: [], colors: null, expires: null }], { ...bindings, __incB137: hit.card.instanceId });
          notes.push('The Incubator transforms into a Phyrexian artifact creature.');
          emit(bindings, { type: 'transformed', sourceId: hit.card.instanceId, definitionId: hit.card.definitionId, controllerId: hit.card.controllerId, faceName: 'Phyrexian Token' });
        }
        continue;
      }
      if (!hit || hit.zone !== 'battlefield' || (base?.cardFaces || []).length < 2) {
        notes.push('It cannot transform.');
        continue;
      }
      hit.card.activeFaceIndex = Number(hit.card.activeFaceIndex || 0) === 0 ? 1 : 0;
      notes.push(`${base.name} transforms into ${base.cardFaces[hit.card.activeFaceIndex]?.name || 'its other face'}.`);
      emit(bindings, { type: 'transformed', sourceId: hit.card.instanceId, definitionId: hit.card.definitionId, controllerId: hit.card.controllerId, faceName: base.cardFaces[hit.card.activeFaceIndex]?.name || null });
      continue;
    }
    if (effect.kind === 'unpreventable') {
      game.unpreventableTurn = game.turnNumber;
      notes.push('Damage can\u2019t be prevented this turn.');
      continue;
    }
    if (effect.kind === 'exile-graveyards') {
      let n = 0;
      for (const p of game.players.filter(x => effect.scope !== 'opponents' || x.playerId !== controllerId)) {
        for (const c of p.deck.graveyard.splice(0)) { c.zone = 'exile'; p.deck.exile.push(c); n++; }
        if (n) game.leftGraveyard = { ...(game.leftGraveyard || {}), [p.playerId]: game.turnNumber };
      }
      notes.push(`${n} graveyard card${n === 1 ? '' : 's'} exiled.`);
      continue;
    }
    if (effect.kind === 'damage-each') {
      // "deals N damage to each creature [you don't control] [and each opponent/player]".
      const creatureOwners = effect.creatures === 'you' ? game.players.filter(p => p.playerId === controllerId) : effect.creatures === 'opponents' ? game.players.filter(p => p.playerId !== controllerId && !p.eliminated) :   /* b125B: "each creature you control" */ effect.creatures === 'bound' ? game.players.filter(p => p.playerId === bindings[effect.creaturesBind]) : effect.creatures ? game.players.filter(p => !p.eliminated) : [];
      // b114 "it deals N damage to each creature blocking it" (Battle-Scarred Goblin; Trailblazer's Torch: the equipped creature deals it)
      const blk = effect.creatures === 'blocking' ? blockersOfB114(game, bindings, effect.attacker) : null;
      const dmgSrc = blk ? blk.attackerId : (effect.srcId || bindings.sourceId);   // b115A: srcId
      const ids = blk ? blk.ids : creatureOwners.flatMap(p => (p.deck?.battlefield || []).filter(c => c.instanceId !== effect.exceptId && cardMatchesFilter(game, c, effect.filter || 'creature')).map(c => c.instanceId));   // b115A: exceptId (each other creature)
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        const dealt = preventDamage(game, id, damageAmount(game, { sourceControllerId: controllerId, colors: sourceColors(game, bindings), targetControllerId: hit.card.controllerId }, amount), dmgSrc);
        markDamage(game, hit.card, dealt);
        if (effect.noRegenDealt && dealt) hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'cant-regenerate', expires: 'cleanup' }];   // b142B: Flamebreak
        if (effect.exileIfDies) hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'exile-if-dies', expires: 'cleanup' }];
        if (dealt) emit(bindings, { type: 'damage-permanent', targetId: id, amount: dealt, sourceId: dmgSrc || null, controllerId });
      }
      const victims = effect.players === 'opponents' ? game.players.filter(p => p.playerId !== controllerId && !p.eliminated) : effect.players === 'all' ? game.players.filter(p => !p.eliminated) : [];
      for (const p of victims) {
        const dealt = preventDamage(game, p.playerId, damageAmount(game, { sourceControllerId: controllerId, colors: sourceColors(game, bindings), targetPlayerId: p.playerId }, amount), bindings.sourceId);
        if (!lifeFixed(game, p)) p.life = Math.max(0, Number(p.life || 0) - dealt);
        if (dealt) emit(bindings, { type: 'damage-player', playerId: p.playerId, amount: dealt, sourceId: bindings.sourceId || null, controllerId, combat: false });
      }
      notes.push(`${effect.sourceName || 'Effect'} deals ${amount} damage to ${[ids.length ? `${ids.length} ${effect.filter || 'creature'}${ids.length === 1 ? '' : 's'}` : '', victims.length ? `${victims.length} player${victims.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ') || 'nothing'}.`);
      for (const id of ids) checkLethal(game, id, notes, bindings);
      continue;
    }
    if (effect.kind === 'damage-from-creature' || effect.kind === 'damage-from-selected-creature') {
      const sourceId = effect.sourceId || bindings[effect.sourceBind] || bindings.sourceId;
      const targetId = effect.targetId || bindings[effect.targetBind] || bindings[effect.bind];
      const src = locateCardInGame(game, sourceId);
      if (!src || src.zone !== 'battlefield')
        throw new Error('The chosen source creature is no longer on the battlefield.');
      const sd = definitionFor(game, src.card);
      const dmg = effect.amount ? Math.max(0, resolveAmount(game, controllerId, effect.amount, { ...bindings, sourceId })) : effectivePower(src.card, sd, game);
      const p = game.players.find(x => x.playerId === targetId);
      const dealt = preventDamage(game, targetId, dmg, sourceId), prevented = dmg - dealt;
      if (p) {
        if (!lifeFixed(game, p)) p.life = Math.max(0, Number(p.life || 0) - dealt);
        notes.push(`${sd?.name || 'Creature'} deals ${dealt} damage to ${p.displayName}${prevented ? ` (${prevented} prevented)` : ''}.`);
        if (dealt)
          emit(bindings, { type: 'damage-player', playerId: p.playerId, amount: dealt, sourceId, controllerId: src.card.controllerId || controllerId, combat: false });
      }
      else {
        const th = locateCardInGame(game, targetId);
        if (!th || th.zone !== 'battlefield')
          throw new Error('The chosen damage target is no longer legal.');
        const thd = definitionFor(game, th.card), lethalBefore = /\bCreature\b/.test(thd?.typeLine || '') ? Math.max(0, effectiveToughness(th.card, thd, game) - Number(th.card.damageMarked || 0)) : /\bPlaneswalker\b/.test(thd?.typeLine || '') ? Math.max(0, Number(th.card.counters?.loyalty || 0)) : null;   // b152A: "excess damage was dealt this way" (Contest of Claws) needs what was lethal before
        markDamage(game, th.card, dealt);
        if (dealt) emit(bindings, { type: 'damage-permanent', targetId, amount: dealt, sourceId, definitionId: src.card.definitionId, controllerId: src.card.controllerId || controllerId, ...(lethalBefore != null ? { lethal: lethalBefore } : {}) });   // the damage tallies (Rith, Impact Resonance, Blazing Effigy)
        notes.push(`${sd?.name || 'Creature'} deals ${dealt} damage to ${cardName(game, th.card)}${prevented ? ` (${prevented} prevented)` : ''}.`);
        checkLethal(game, targetId, notes, bindings);
      }
      if (effect.sacrificeSource) {
        const live = locateCardInGame(game, sourceId);
        if (live?.zone === 'battlefield') {
          moveCard(game, sourceId, 'graveyard', { moveReason: 'sacrifice', onEvent: e => emit(bindings, e) });
          notes.push(`${sd?.name || 'Creature'} is sacrificed.`);
        }
      }
      continue;
    }
    if (effect.kind === 'fight') {
      const aId = effect.sourceId || bindings[effect.sourceBind] || bindings.sourceId, bId = effect.targetId || bindings[effect.targetBind] || bindings[effect.bind];
      const a = locateCardInGame(game, aId), b = locateCardInGame(game, bId);
      if (!a || !b || a.zone !== 'battlefield' || b.zone !== 'battlefield')
        throw new Error('Both creatures must still be on the battlefield to fight.');
      const ad = definitionFor(game, a.card), bd = definitionFor(game, b.card), ap = effect.useToughness ? effectiveToughness(a.card, ad, game) : effectivePower(a.card, ad, game), bp = effect.useToughness ? effectiveToughness(b.card, bd, game) : effectivePower(b.card, bd, game),   /* b142B: Grim Contest */ toA = preventDamage(game, aId, bp, bId), toB = preventDamage(game, bId, ap, aId);
      a.card.damageMarked = Number(a.card.damageMarked || 0) + toA;
      b.card.damageMarked = Number(b.card.damageMarked || 0) + toB;
      // Each creature dealt its damage as a source: the damage tallies (Rith, Impact Resonance, Blazing Effigy) see both.
      if (toB) emit(bindings, { type: 'damage-permanent', targetId: bId, amount: toB, sourceId: aId, definitionId: a.card.definitionId, controllerId: a.card.controllerId || controllerId });
      if (toA) emit(bindings, { type: 'damage-permanent', targetId: aId, amount: toA, sourceId: bId, definitionId: b.card.definitionId, controllerId: b.card.controllerId });
      for (const x of [a, b]) emit(bindings, { type: 'b195B-fight', sourceId: x.card.instanceId, definitionId: x.card.definitionId, controllerId: x.card.controllerId || x.player?.playerId });   // b195B: Foe-Razer Regent
      notes.push(`${ad?.name || 'Creature'} and ${bd?.name || 'creature'} fight (${toB} and ${toA} damage dealt after prevention).`);
      checkLethal(game, aId, notes, bindings);
      checkLethal(game, bId, notes, bindings);
      continue;
    }
    if (effect.kind === 'zone-each') {
      const scope = effect.scope || 'all';
      const players = scope === 'you' ? [controller] : scope === 'opponents' ? game.players.filter(p => p.playerId !== controllerId && !p.eliminated) : scope === 'target-player' ? [game.players.find(p => p.playerId === (effect.playerId || bindings[effect.playerBind]))].filter(Boolean) : game.players.filter(p => !p.eliminated);
      let moved = 0;
      const ids = [];
      for (const p of players)
        for (const c of [...(p.deck?.battlefield || [])])
          if (cardMatchesFilter(game, c, effect.xFilter ? String(effect.filter).replace(/(>=|<=)X$/, `$1${Math.max(0, Number(bindings.X) || 0)}`) : (effect.filter || 'permanent')) && zoneEachExtra(game, c, effect, bindings, amount))   /* b130B: the chosen number */
            ids.push(c.instanceId);
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield')
          continue;
        const d = definitionFor(game, hit.card);
        if (effect.to === 'graveyard' && effect.destroy && (isIndestructible(hit.card, d, game) || (regenerates(game, hit.card, notes, !!effect.noRegen))))
          continue;
        const was = { id, controllerId: hit.card.controllerId || hit.player?.playerId, definitionId: hit.card.definitionId, typeLine: definitionFor(game, hit.card)?.typeLine || '', token: !!hit.card.token };
        moveCard(game, id, effect.to, { onEvent: e => emit(bindings, e), ...(effect.sacrifice ? { moveReason: 'sacrifice' } : {}) });
        bindings.movedThisWayCards = [...(bindings.movedThisWayCards || []), was];
        moved++;
      }
      bindings.movedThisWay = moved;
      if (effect.to === 'exile' && ids.length) bindings.lastMoved = ids.filter(id => locateCardInGame(game, id)?.zone === 'exile');   // b120B: "Exile each creature you control. Return those cards …" (Ghostway): the cards just exiled
      notes.push(`${moved} ${String(effect.filter || 'permanent').split('|')[0]}${moved === 1 ? '' : 's'} ${effect.to === 'graveyard' ? 'move to graveyards' : effect.to === 'exile' ? 'are exiled' : 'move zones'}.`);
      continue;
    }
    if (effect.kind === 'untap-selection') {
      const ids = [].concat(bindings[effect.bind] || []);
      for (const id of ids) { const hit = locateCardInGame(game, id); if (hit) setTapped(hit.card, false); }
      notes.push(`${ids.length} land${ids.length === 1 ? '' : 's'} untapped.`);
      continue;
    }
    if (effect.kind === 'grant-keyword-each') {
      const players = effect.scope === 'opponents' ? game.players.filter(p => p.playerId !== controllerId && !p.eliminated) : effect.scope === 'all' ? game.players.filter(p => !p.eliminated) : [controller];
      const only = effect.onlyIds ? new Set([].concat(bindings[effect.onlyIds] || [])) : null;
      let changed = 0;
      for (const p of players)
        for (const c of p.deck?.battlefield || [])
          if ((only ? only.has(c.instanceId) : cardMatchesFilter(game, c, effect.filter || 'creature')) && !(effect.exceptSource && c.instanceId === bindings.sourceId)) {
            c.temporaryEffects = c.temporaryEffects || [];
            c.temporaryEffects.push({ kind: 'keyword', keyword: effect.keyword, enabled: effect.enabled !== false, expires: effect.expires === 'your-next-turn' ? `turn-start:${controllerId}` : (effect.expires || 'cleanup') });
            changed++;
          }
      notes.push(`${changed} permanent${changed === 1 ? '' : 's'} ${effect.enabled === false ? 'lose' : 'gain'} ${effect.keyword}.`);
      continue;
    }
    if (effect.kind === 'grant-cast-zone') {
      controller.temporaryPermissions = controller.temporaryPermissions || [];
      controller.temporaryPermissions.push({ kind: 'cast-from-zone', zone: effect.zone || 'graveyard', expires: effect.expires || 'cleanup', ...(effect.subtype ? { subtype: effect.subtype } : {}) });   // b153B: Liliana, Untouched by Death "Zombie spells"
      notes.push(`${controller.displayName} may cast cards from their ${effect.zone || 'graveyard'} this turn.`);
      continue;
    }
    if (effect.kind === 'prevent-damage') {
      const targetId = effect.toController ? controllerId : resolveBoundId(effect, bindings);
      if (!targetId)
        throw new Error('Damage-prevention target is unavailable.');
      game.damagePrevention = game.damagePrevention || [];
      game.damagePrevention.push({ targetId, amount, expires: effect.expires || 'cleanup', ...(effect.countPrevented ? { countPrevented: true } : {}) });
      notes.push(`The next ${amount} damage to the chosen target is prevented.`);
      continue;
    }
    if (effect.kind === 'force-block') {
      const blockerId = effect.blockerId || bindings[effect.blockerBind], attackerId = effect.attackerId || bindings[effect.attackerBind], hit = locateCardInGame(game, blockerId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('Forced blocker is unavailable.');
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'forced-block', attackerId, expires: effect.expires || 'end-combat' });
      notes.push(`${cardName(game, hit.card)} must block the chosen creature this combat if able.`);
      continue;
    }
    if (effect.kind === 'combat-restriction') {
      const targetId = resolveBoundId(effect, bindings), hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('Combat-restriction target is no longer on the battlefield.');
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'combat-restriction', restriction: effect.restriction, expires: effect.expires === 'your-next-turn' ? `turn-start:${controllerId}` : (effect.expires || 'cleanup') });
      notes.push(`${cardName(game, hit.card)} gains a temporary combat restriction.`);
      continue;
    }
    if (effect.kind === 'destroy-selected-many') {
      const raw = bindings[effect.bind] || {};
      const ids = Array.isArray(raw) ? raw : Object.values(raw).filter(Boolean);
      let moved = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield')
          continue;
        const d = definitionFor(game, hit.card);
        if (isIndestructible(hit.card, d, game)) {
          notes.push(`${d?.name || 'Permanent'} is indestructible and is not destroyed.`);
          continue;
        }
        if (regenerates(game, hit.card, notes, !!effect.noRegen)) continue;
        moveCard(game, id, 'graveyard', { onEvent: e => emit(bindings, e) });
        moved++;
      }
      notes.push(`${moved} selected permanent${moved === 1 ? '' : 's'} ${moved === 1 ? 'is' : 'are'} destroyed.`);
      continue;
    }
    if (['destroy', 'exile', 'bounce', 'sacrifice'].includes(effect.kind)) {
      const targetId = resolveBoundId(effect, bindings);
      if (!targetId)
        throw new Error(`${effect.kind} requires a target or selection.`);
      const hit = locateCardInGame(game, targetId);
      // "Return Research the Deep to its owner's hand." — a resolving spell goes to the hand instead of the graveyard.
      // "Return target spell or creature to its owner's hand." (Unsubstantiate, Venser): a spell on the stack goes to its owner's hand; a copy ceases to exist.
      if (effect.kind === 'bounce' && !hit && (game.stack || []).some(x => x.id === targetId && (x.kind === 'spell' || x.kind === 'spell-copy'))) {
        const i = game.stack.findIndex(x => x.id === targetId), [obj] = game.stack.splice(i, 1);
        if (obj.kind === 'spell' && !obj.isCopy && !obj.card?.castCopy) { const owner = ownerFor(game, obj.card, game.players.find(p => p.playerId === obj.controllerId)); obj.card.zone = 'hand'; obj.card.controllerId = owner.playerId; owner.deck.hand.push(obj.card); }
        notes.push(`${obj.label || cardName(game, obj.card)} returns to its owner's hand.`);
        continue;
      }
      if (effect.kind === 'bounce' && targetId === bindings.sourceId && (hit?.zone === 'stack' || (!hit && game.resolvingSpellId === targetId))) { game.spellToHand = targetId; notes.push('It returns to its owner\u2019s hand as it finishes resolving.'); continue; }
      // "When this creature dies, exile it." (Glissa's Retriever): the card that just died is exiled from the graveyard.
      if (effect.kind === 'exile' && effect.bind === 'eventCard' && hit?.zone === 'graveyard') {
        moveCard(game, targetId, 'exile', { onEvent: e => emit(bindings, e) });
        notes.push(`${definitionFor(game, hit.card)?.name || 'It'} is exiled from the graveyard.`);
        continue;
      }
      // "Whenever an attacking creature you control dies, return that card to its owner's hand." (Ares): from the graveyard.
      if (effect.kind === 'bounce' && (effect.bind === 'eventCard' || effect.bind === 'thatCard') && hit?.zone === 'graveyard') {
        moveCard(game, targetId, 'hand', { onEvent: e => emit(bindings, e) });
        notes.push(`${definitionFor(game, hit.card)?.name || 'It'} returns from the graveyard to its owner's hand.`);
        continue;
      }
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The selected permanent is no longer on the battlefield.');
      const d = definitionFor(game, hit.card), name = d?.name || 'Permanent';
      if (effect.kind === 'destroy' && isIndestructible(hit.card, d, game)) {
        notes.push(`${name} is indestructible and is not destroyed.`);
        continue;
      }
      const to = effect.kind === 'exile' ? 'exile' : effect.kind === 'bounce' ? 'hand' : 'graveyard';
      if (effect.kind === 'destroy' && regenerates(game, hit.card, notes, !!effect.noRegen)) continue;
      if (effect.kind === 'destroy' && Number(hit.card?.counters?.shield || 0) > 0) {
        hit.card.counters.shield = Math.max(0, Number(hit.card.counters.shield) - 1);
        notes.push(`${name}'s shield counter prevents the destruction.`);
        continue;
      }
      rememberLast(game, bindings, hit, d);
      // Remember what a permanent exiled ("return the exiled card", "until this leaves the battlefield").
      const linker = effect.kind === 'exile' && targetId !== bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (linker && linker.zone === 'battlefield') {
        if (effect.untilLeaves) linker.card.untilLeavesExile = [...(linker.card.untilLeavesExile || []), targetId];
      }
      moveCard(game, targetId, to, { moveReason: effect.kind === 'sacrifice' ? 'sacrifice' : null, onEvent: e => emit(bindings, e) });
      notes.push(`${name} ${effect.kind === 'bounce' ? 'returns to its owner’s hand' : effect.kind === 'exile' ? 'is exiled' : effect.kind === 'sacrifice' ? 'is sacrificed' : 'is destroyed'}.`);
      continue;
    }
    if (effect.kind === 'sacrifice-many') {
      const players = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.playerBind]);
      const raw = bindings[effect.bind] || {};
      for (const p of players) {
        const ids = Array.isArray(raw) ? raw : (raw[p.playerId] || []);
        // A player sacrifices as many as they can; fewer legal permanents than required is not an error.
        const available = (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter || 'permanent') && !(effect.notSource && c.instanceId === bindings.sourceId)).length;   // batch 10 review: "sacrifice another …" never counts this permanent
        const need = Math.min(amount, available);
        if (effect.requireDone && need < amount) bindings.__notDone = true;   // "If you do": it didn't happen
        if (ids.length < need)
          throw new Error(`${p.displayName} must choose ${need} permanent${need === 1 ? '' : 's'} to sacrifice.`);
        for (const id of ids.slice(0, need)) {
          const hit = locateCardInGame(game, id);
          if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player.playerId) !== p.playerId)
            throw new Error('A sacrifice choice is no longer legal.');
          const n = cardName(game, hit.card);
          // "… where X is that creature's power" after "sacrifice another creature" (Disciple of Bolas): its last power.
          { const sd = definitionFor(game, hit.card); bindings.sacrificedPower = Math.max(0, Number(effectivePower(hit.card, sd, game) || 0)); bindings.sacrificedToughness = Math.max(0, Number(effectiveToughness(hit.card, sd, game) || 0)); bindings.sacrificedManaValue = Number(sd?.manaValue ?? sd?.cmc ?? 0); bindings.sacrificedTypeLine = String(sd?.typeLine || ''); bindings.sacrificedToken = !!hit.card.token; bindings.sacrificedColors = sd?.colors || []; bindings.sacrificedSuspected = !!hit.card.suspected; }   // b177C
          moveCard(game, id, 'graveyard', { moveReason: 'sacrifice', onEvent: e => emit(bindings, e) });
          notes.push(`${p.displayName} sacrifices ${n}.`);
        }
      }
      continue;
    }
    if (effect.kind === 'counter') {
      const targetId = resolveBoundId(effect, bindings);
      if (!targetId && effect.optional) { notes.push('No creature was chosen.'); continue; }
      const hit = locateCardInGame(game, targetId);
      if ((!hit || hit.zone !== 'battlefield') && effect.bind === 'sourceId' && targetId) { notes.push('It is no longer on the battlefield, so it gets no counters.'); continue; }   // b120B: "sacrifice a creature or land. If you do, put counters on this creature" (Harvester Troll sacrificed itself)
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The counter target is no longer legal.');
      const oldValue = Number(hit.card?.counters?.[effect.counter || '+1/+1'] || 0);
      const real = counterCount(game, hit.card.controllerId || hit.player?.playerId, effect.counter || '+1/+1', amount, { creature: isCreature(definitionFor(game, hit.card)) });
      if (real !== amount) notes.push(`(${real} counters instead of ${amount}.)`);
      addCounter(hit.card, effect.counter || '+1/+1', real);
      const newValue = Number(hit.card?.counters?.[effect.counter || '+1/+1'] || 0);
      notes.push(`${cardName(game, hit.card)} gets ${amount} ${effect.counter || '+1/+1'} counter${amount === 1 ? '' : 's'}.`);
      emit(bindings, { type: 'counter-added', targetId, controllerId: hit.card.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: effect.counter || '+1/+1', amount, oldValue, newValue });
      checkLethal(game, targetId, notes, bindings);
      continue;
    }
    if (effect.kind === 'counter-each') {
      const player = effect.scope === 'opponents' || effect.scope === 'all' ? null : controller;
      const rows = [];
      for (const p of (player ? [player] : game.players.filter(x => !x.eliminated && (effect.scope === 'all' || x.playerId !== controllerId))))
        for (const c of p.deck?.battlefield || [])
          if (cardMatchesFilter(game, c, effect.filter || 'creature') && !(effect.other && c.instanceId === bindings.sourceId) && !(effect.exceptBind && [].concat(bindings[effect.exceptBind] || []).includes(c.instanceId)))   // b141A: "each other creature" after a target leaves the target out
            rows.push(c);
      for (const c of rows) {
        addCounter(c, effect.counter || '+1/+1', counterCount(game, c.controllerId, effect.counter || '+1/+1', amount, { creature: isCreature(definitionFor(game, c)) }));
        emit(bindings, { type: 'counter-added', targetId: c.instanceId, controllerId: c.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: effect.counter || '+1/+1', amount });
      }
      notes.push(`${rows.length} permanent${rows.length === 1 ? '' : 's'} get ${amount} ${effect.counter || '+1/+1'} counter${amount === 1 ? '' : 's'}.`);
      continue;
    }
    if (effect.kind === 'remove-counter') {
      const targetId = resolveBoundId(effect, bindings);
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The counter-removal target is no longer legal.');
      addCounter(hit.card, effect.counter || '+1/+1', -amount);
      notes.push(`${amount} ${effect.counter || '+1/+1'} counter${amount === 1 ? '' : 's'} removed from ${cardName(game, hit.card)}.`);
      if (amount > 0 && effect.amount?.kind === 'b114-counters-on') emit(bindings, { type: 'counter-removed', sourceId: hit.card.instanceId, controllerId, counter: effect.counter, amount });   // "that many" after it (batch 1)
      checkLethal(game, targetId, notes, bindings);
      continue;
    }
    if (effect.kind === 'tap-many' || effect.kind === 'untap-many') {
      const ids = resolveSelectionIds(effect, bindings), tap = effect.kind === 'tap-many';
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone === 'battlefield')
          setTapped(hit.card, tap);
      }
      notes.push(`${ids.length} permanent${ids.length === 1 ? '' : 's'} ${tap ? 'tap' : 'untap'}.`);
      continue;
    }
    if (effect.kind === 'tap' || effect.kind === 'untap') {
      // batch 21 review: "… gains indestructible until end of turn. Tap it." in an activated ability (Soul of Windgrace) has no event card: "it" is the source.
      const targetId = resolveBoundId(effect, bindings) || (effect.bind === 'eventCard' && !('eventCard' in bindings) ? bindings.sourceId : null);
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('Tap/untap target is no longer legal.');
      const wasTappedB119C = !!hit.card.tapped;   // b119C: "Whenever you tap an untapped creature an opponent controls"
      if (!setTapped(hit.card, effect.kind === 'tap')) { notes.push(`${cardName(game, hit.card)} stays tapped; a stun counter is removed.`); continue; }
      notes.push(`${cardName(game, hit.card)} ${effect.kind === 'tap' ? 'taps' : 'untaps'}.`);
      emit(bindings, { type: effect.kind === 'tap' ? 'tapped' : 'untapped', sourceId: targetId, controllerId: hit.card.controllerId, byControllerId: controllerId, wasTapped: wasTappedB119C });
      continue;
    }
    if (effect.kind === 'graveyard-zone-each') {
      const players = effect.scope === 'target-player' ? [game.players.find(p => p.playerId === (effect.playerId || bindings[effect.playerBind]))].filter(Boolean) : effect.scope === 'opponents' ? game.players.filter(p => p.playerId !== controllerId && !p.eliminated) : effect.scope === 'all' ? game.players.filter(p => !p.eliminated) : [controller];
      let moved = 0; const movedIds = [];
      for (const p of players) {
        const ids = (p.deck.graveyard || []).filter(c => cardMatchesFilter(game, c, effect.filter || 'card')).map(c => c.instanceId);
        for (const id of ids) {
          moveCard(game, id, effect.to, { tapped: !!effect.tapped, ...(effect.to === 'battlefield' ? { controllerId: effect.underYourControl ? controllerId : p.playerId } : {}), onEvent: e => emit(bindings, e) });
          moved++; movedIds.push(id);
        }
      }
      if (effect.to === 'battlefield') bindings.lastMoved = movedIds.filter(id => locateCardInGame(game, id)?.zone === 'battlefield');   // b121B: "Sacrifice them at the beginning of the next end step" (Push the Limit)
      notes.push(`${moved} card${moved === 1 ? '' : 's'} move from graveyards.`);
      continue;
    }
    if (effect.kind === 'extra-turn') {
      const targetId = effect.playerId || bindings[effect.playerBind] || controllerId;
      if (!game.players.some(p => p.playerId === targetId))
        throw new Error('Extra-turn player is unavailable.');
      game.extraTurnQueue = game.extraTurnQueue || [];
      game.extraTurnQueue.push(targetId);
      notes.push(`${game.players.find(p => p.playerId === targetId)?.displayName || 'Player'} gets an extra turn.`);
      continue;
    }
    if (effect.kind === 'extra-land-play') {
      controller.counters = controller.counters || {};
      controller.counters.extraLandPlaysThisTurn = Number(controller.counters.extraLandPlaysThisTurn || 0) + Number(effect.amount || 1);
      notes.push(`${controller.displayName} may play ${effect.amount || 1} additional land this turn.`);
      continue;
    }
    if (effect.kind === 'counter-those') {
      const ids = bindings.__tappedNow || [];
      for (const id of ids) { const hit = locateCardInGame(game, id); if (hit?.zone === 'battlefield') { hit.card.counters = hit.card.counters || {}; hit.card.counters[effect.counter] = Number(hit.card.counters[effect.counter] || 0) + 1; } }
      notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} get a ${effect.counter} counter.`);
      continue;
    }
    if (effect.kind === 'tap-each' || effect.kind === 'untap-each') {
      const tap = effect.kind === 'tap-each';
      const players = effect.scope === 'target-player' ? [game.players.find(p => p.playerId === (effect.playerId || bindings[effect.playerBind]))].filter(Boolean) : effect.scope === 'opponents' ? game.players.filter(p => p.playerId !== controllerId) : [controller];
      let n = 0;
      for (const p of players)
        for (const c of p.deck?.battlefield || [])
          if (cardMatchesFilter(game, c, effect.filter || 'creature')) {
            setTapped(c, tap);
            n++;
            (bindings.__tappedNow = bindings.__tappedNow || []).push(c.instanceId);
          }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} ${tap ? 'tap' : 'untap'}.`);
      continue;
    }
    if (effect.kind === 'pump') {
      const targetId = resolveBoundId(effect, bindings);
      const hit = locateCardInGame(game, targetId);
      // An earlier part of the same effect may already have killed it (Tragic Slip): nothing more happens to it.
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); continue; }
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      const sizedPt = v => /X/i.test(String(v)) ? (String(v).startsWith('-') ? -1 : 1) * Math.max(0, resolveAmount(game, controllerId, 'X', bindings)) : Number(v || 0);
      effect = { ...effect, power: sizedPt(effect.power), toughness: sizedPt(effect.toughness) };
      hit.card.temporaryEffects.push({ kind: 'pt', power: Number(effect.power || 0), toughness: Number(effect.toughness || 0), expires: effect.expires === 'your-next-turn' ? `turn-start:${controllerId}` : (effect.expires || 'cleanup') });
      if (effect.exileIfDies) hit.card.temporaryEffects.push({ kind: 'exile-if-dies', expires: 'cleanup' });
      notes.push(`${cardName(game, hit.card)} gets ${Number(effect.power || 0) >= 0 ? '+' : ''}${Number(effect.power || 0)}/${Number(effect.toughness || 0) >= 0 ? '+' : ''}${Number(effect.toughness || 0)} until end of ${effect.expires === 'end-combat' ? 'combat' : 'turn'}.`);
      checkLethal(game, targetId, notes, bindings);
      continue;
    }
    if (effect.kind === 'pump-each') {
      const players = effect.scope === 'opponents' ? game.players.filter(p => p.playerId !== controllerId) : effect.scope === 'all' ? game.players.filter(p => !p.eliminated) : [controller];
      // "-X/-X": X chosen as the spell was cast.
      const sized = v => /X/i.test(String(v)) ? (String(v).startsWith('-') ? -1 : 1) * Math.max(0, resolveAmount(game, controllerId, 'X', bindings)) : Number(v || 0);
      effect = { ...effect, power: sized(effect.power), toughness: sized(effect.toughness) };
      let n = 0;
      for (const p of players)
        for (const c of p.deck?.battlefield || [])
          if (cardMatchesFilter(game, c, effect.filter || 'creature') && !(effect.exceptSource && c.instanceId === bindings.sourceId) && !(effect.exceptBind && [].concat(bindings[effect.exceptBind] || []).includes(c.instanceId))) {   // batch 18 review: exceptBind
            c.temporaryEffects = c.temporaryEffects || [];
            c.temporaryEffects.push({ kind: 'pt', power: Number(effect.power || 0), toughness: Number(effect.toughness || 0), expires: effect.expires || 'cleanup' });
            n++;
          }
      notes.push(`${n} permanent${n === 1 ? '' : 's'} get the temporary power/toughness change.`);
      continue;
    }
    if (effect.kind === 'grant-keyword') {
      const targetId = resolveBoundId(effect, bindings);
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The keyword target is no longer legal.');
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'keyword', keyword: effect.keyword, enabled: effect.enabled !== false, expires: effect.expires === 'your-next-turn' ? `turn-start:${controllerId}` : (effect.expires || 'cleanup') });   // b190C: Erhnam Djinn, 'your-next-turn' was never removed
      notes.push(`${cardName(game, hit.card)} ${effect.enabled === false ? 'loses' : 'gains'} ${effect.keyword}${effect.expires === 'permanent' ? '' : ' until end of turn'}.`);
      continue;
    }
    if (effect.kind === 'create-token') {
      if (effect.chooseBind && effect.alt?.[bindings[effect.chooseBind]]) effect = { ...effect, ...effect.alt[bindings[effect.chooseBind]], chooseBind: null };
      const probe = makeToken(game, controller, effect, 0);
      const made = tokenCount(game, controllerId, amount, { creature: isCreature(definitionFor(game, probe)) });
      for (let i = 0; i < made; i++) {
        const token = makeToken(game, controller, effect, i);
        if (effect.tempKeywords?.length) token.temporaryEffects = effect.tempKeywords.map(keyword => ({ kind: 'keyword', keyword, enabled: true, expires: 'cleanup' }));
        if (effect.tempExtraB122A) token.temporaryEffects = [...(token.temporaryEffects || []), ...effect.tempExtraB122A.map(x => ({ ...x }))];   // b122A: Legion Warboss
        if (effect.tapped) token.tapped = true;
        controller.deck.battlefield.push(token);
        bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
        if (effect.attacking) enterAttacking(game, controllerId, token, effect.defenderB160C ? { defendingPlayer: bindings[effect.defenderB160C] } : bindings);   // b160C: Stampede Surfer attacks each opponent in turn. build 112: "that's (tapped and) attacking"
        emit(bindings, { type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: definitionFor(game, token)?.typeLine || '' });
        emit(bindings, { type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, ownerId: controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
      }
      notes.push(`${controller.displayName} creates ${made} ${effect.name || effect.tokenName || 'token'} token${made === 1 ? '' : 's'}.`);
      continue;
    }
    if (effect.kind === 'return-from-graveyard') {
      const targetId = resolveBoundId(effect, bindings);
      if ((targetId === null || targetId === undefined) && bindings[effect.bind] === null) continue;   // batch 47 review: an optional ("up to one") graveyard target left unchosen
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'graveyard')
        throw new Error('The selected graveyard card is no longer legal.');
      const d = definitionFor(game, hit.card), to = effect.to || 'hand';
      rememberLast(game, bindings, hit, d);
      moveCard(game, targetId, to, { controllerId, to, tapped: !!effect.tapped, onEvent: e => emit(bindings, e) });
      if (effect.attacking && to === 'battlefield') { const now = locateCardInGame(game, targetId); if (now?.zone === 'battlefield') enterAttacking(game, controllerId, now.card, bindings); }
      notes.push(`${d?.name || 'Card'} returns from the graveyard to ${to === 'battlefield' ? 'the battlefield' : 'its owner’s hand'}.`);
      continue;
    }
    if (effect.kind === 'move-zone') {
      const targetId = resolveBoundId(effect, bindings);
      if ((targetId === null || targetId === undefined) && effect.bind && bindings[effect.bind] === null) continue;   // batch 50 review: an optional ("up to one") target left unchosen
      const hit = locateCardInGame(game, targetId);
      if (!hit && effect.fromZone) continue;
      if (!hit)
        throw new Error('The selected card is no longer in a tracked zone.');
      // The Scarab God: "return it to its owner's hand at the beginning of the next end step" — only if it is still there.
      if (effect.fromZone && hit.zone !== effect.fromZone) { notes.push(`${cardName(game, hit.card)} is no longer in the ${effect.fromZone}.`); continue; }
      const n = cardName(game, hit.card);
      moveCard(game, targetId, effect.to, { controllerId: effect.controllerId || controllerId, position: effect.position || 'bottom', tapped: !!effect.tapped, onEvent: e => emit(bindings, e) });
      notes.push(`${n} moves to ${effect.to}.`);
      if (effect.to === 'exile') bindings.exiledCard = targetId;   // "the exiled card's toughness" (Scour the Desert)
      if (effect.to === 'exile') bindings.lastMoved = [targetId];   // b118B: "You may play that card this turn" / "Until the end of your next turn, you may play that card" after exiling a card from a graveyard (permit-recent reads it)
      continue;
    }
    if (effect.kind === 'choose-color') {
      const targetId = effect.targetId || bindings[effect.bind] || bindings.sourceId;
      const hit = locateCardInGame(game, targetId);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('The permanent that needs a color choice is unavailable.');
      const color = effect.color || bindings[effect.colorBind || 'color'];
      if (!['W', 'U', 'B', 'R', 'G'].includes(color))
        throw new Error('A legal color must be chosen.');
      hit.card.chosenColor = color; bindings.chosenColor = color;
      notes.push(`${cardName(game, hit.card)} has ${color} chosen.`);
      continue;
    }
    if (effect.kind === 'choose-creature-type') {
      const targetId = effect.targetId || bindings.sourceId;
      const hit = locateCardInGame(game, targetId);
      const value = String(effect.value || bindings[effect.bind || 'creatureType'] || '').trim();
      if (!value)
        throw new Error('Choose a creature type.');
      bindings.chosenCreatureType = value;
      // A spell (Kindred Dominance) remembers the type only while it resolves.
      if (!hit || hit.zone !== 'battlefield') { if (hit?.zone === 'stack' || !hit) { notes.push(`${value} is chosen.`); continue; } throw new Error('The permanent that needs a creature type choice is unavailable.'); }
      hit.card.chosenCreatureType = value;
      notes.push(`${cardName(game, hit.card)} has ${value} chosen.`);
      continue;
    }
    if (effect.kind === 'add-mana') {
      const color = effect.color || bindings[effect.colorBind || 'manaColor'];
      if (!['W', 'U', 'B', 'R', 'G', 'C'].includes(color))
        throw new Error('A legal mana color/type must be chosen.');
      if (effect.distinct && new Set(effect.distinct.map(b => bindings[b])).size < effect.distinct.length) throw new Error('Choose different colors for each mana.');   // checked before any is added
      controller.mana.available[color] = Number(controller.mana.available[color] || 0) + amount;
      controller.mana.floating = controller.mana.floating || { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
      controller.mana.floating[color] = Number(controller.mana.floating[color] || 0) + amount;
      if (bindings.sourceTag) { controller.mana.tags = controller.mana.tags || []; for (let k = 0; k < amount; k++) controller.mana.tags.push({ color, tag: bindings.sourceTag }); }
      notes.push(`${controller.displayName} adds ${amount} ${color} mana.`);
      continue;
    }
    if (effect.kind === 'double-power') {
      const id = resolveBoundId(effect, bindings), hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('Power-doubling target is unavailable.');
      const current = effectivePower(hit.card, definitionFor(game, hit.card), game);
      hit.card.temporaryEffects = hit.card.temporaryEffects || [];
      hit.card.temporaryEffects.push({ kind: 'pt', power: current, toughness: 0, expires: effect.expires || 'cleanup' });
      notes.push(`${cardName(game, hit.card)}'s power is doubled.`);
      continue;
    }
    if (effect.kind === 'double-counter') {
      const id = resolveBoundId(effect, bindings) || (effect.bind === 'eventCard' ? bindings.sourceId : null), hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield')
        throw new Error('Counter-doubling target is unavailable.');
      // "Double the number of each kind of counter on target creature." (Ferrafor): every kind it has.
      for (const kind of /^each kind of$/i.test(effect.counter) ? Object.keys(hit.card.counters || {}) : [effect.counter]) {
        const cur = Number(hit.card.counters?.[kind] || 0);
        if (!cur) continue;
        addCounter(hit.card, kind, cur);
        notes.push(`${cardName(game, hit.card)} now has ${cur * 2} ${kind} counters.`);
      }
      continue;
    }
    if (effect.kind === 'exchange-life') {
      const q = game.players.find(p => p.playerId === (effect.playerId || bindings[effect.playerBind]));
      if (!q)
        throw new Error('Life-exchange opponent is unavailable.');
      const a = controller.life;
      controller.life = q.life;
      q.life = a;
      notes.push(`${controller.displayName} and ${q.displayName} exchange life totals.`);
      // Phase 14: an exchange is a gain for one and a loss for the other (CR 119.5): "If you lost life this way, draw that many cards" (Mister Negative).
      for (const [pl, before] of [[controller, a], [q, controller.life]]) {
        const d = Number(pl.life || 0) - Number(before || 0);
        if (d) emit(bindings, { type: d > 0 ? 'life-gained' : 'life-lost', playerId: pl.playerId, amount: Math.abs(d), sourceId: bindings.sourceId || null, controllerId });
      }
      if (controller.life < a) bindings.thatMany = a - controller.life;
      continue;
    }
    if (effect.kind === 'attach') {
      const eid = effect.equipmentId || bindings[effect.equipmentBind], cid = effect.creatureId || bindings[effect.creatureBind], eq = locateCardInGame(game, eid), cr = locateCardInGame(game, cid);
      if (eq && eq.zone !== 'battlefield' && effect.equipmentBind === 'sourceId' && cr?.zone === 'battlefield') { notes.push('The Equipment is not on the battlefield, so it is not attached.'); continue; }   // b120C: "you may return this card …, then attach it" (Sword of the Meek) declined
      // batch 24 review: "Attach up to one target Equipment you control to this creature" with no Equipment chosen does nothing.
      if ((!eid && effect.equipmentBind !== 'sourceId') || (!cid && effect.creatureBind !== 'sourceId')) { notes.push('Nothing was chosen to attach.'); continue; }
      if (!eq || eq.zone !== 'battlefield' || !cr || cr.zone !== 'battlefield')
        throw new Error('Attachment target is unavailable.');
      const was = eq.card.attachedTo && eq.card.attachedTo !== cid ? locateCardInGame(game, eq.card.attachedTo) : null;
      if (was?.card?.attachments) was.card.attachments = was.card.attachments.filter(x => x !== eid);
      const prevHostId = eq.card.attachedTo;
      eq.card.attachedTo = cid;
      if (prevHostId !== cid) { if (prevHostId) emit(bindings, { type: 'unattached', sourceId: eid, hostId: prevHostId, attackerId: prevHostId, controllerId: eq.card.controllerId }); emit(bindings, { type: 'attached', sourceId: eid, hostId: cid, typeLine: definitionFor(game, eq.card)?.typeLine || '', controllerId: eq.card.controllerId, hostControllerId: cr.card.controllerId }); }   // b115C: "becomes attached / unattached"
      cr.card.attachments = cr.card.attachments || [];
      if (!cr.card.attachments.includes(eid))
        cr.card.attachments.push(eid);
      notes.push(`${cardName(game, eq.card)} attaches to ${cardName(game, cr.card)}.`);
      continue;
    }
    if (effect.kind === 'copy-stack') {
      const id = effect.stackId || bindings[effect.bind], obj = (game.stack || []).find(x => x.id === id);
      if (!obj || !['spell', 'spell-copy', 'ability', 'trigger'].includes(obj.kind)) {
        if (effect.soft) { notes.push('That spell is no longer on the stack.'); continue; }
        throw new Error('The targeted spell is no longer on the stack.');
      }
      // The copy is controlled by whoever copied it (Reverberate, Dualcaster Mage); "copy it twice" makes several.
      const times = Math.max(1, resolveAmount(game, controllerId, effect.times ?? 1, bindings));
      for (let n = 0; n < times; n++) {
        const copy = structuredClone(obj);
        copy.id = `stack-copy:${Date.now()}:${Math.random()}`;
        copy.kind = obj.kind === 'spell' || obj.kind === 'spell-copy' ? 'spell-copy' : obj.kind;
        copy.isCopy = true;
        copy.controllerId = controllerId;
        copy.retarget = !!effect.retarget;
        if (copy.card) copy.card = { ...copy.card, instanceId: `copy:${copy.card.instanceId}:${Date.now()}:${n}`, token: true, zone: 'stack' };
        game.stack.push(copy);
        if (copy.kind === 'spell-copy' && copy.card) emit(bindings, { type: 'spell-copied', sourceId: copy.card.instanceId, definitionId: copy.card.definitionId, controllerId, typeLine: definitionFor(game, obj.card)?.typeLine || '' });   // b153C: "Whenever you copy a spell"
      }
      notes.push(`${obj.label || 'Spell'} is copied${times > 1 ? ` ${times} times` : ''}.`);
      continue;
    }
    if (effect.kind === 'lose-life-lost') {
      // Warlock Class: "each opponent loses life equal to the life they lost this turn."
      for (const p of game.players.filter(x => !x.eliminated && x.playerId !== controllerId)) {
        const l = game.lostLifeAmount?.[p.playerId], n = l?.turn === game.turnNumber ? Number(l.n || 0) : 0;
        if (!n || lifeFixed(game, p)) { notes.push(`${p.displayName} loses no life.`); continue; }
        p.life = Math.max(0, Number(p.life || 0) - n);
        notes.push(`${p.displayName} loses ${n} life.`);
        emit(bindings, { type: 'life-lost', playerId: p.playerId, amount: n, sourceId: bindings.sourceId || null, controllerId });
      }
      continue;
    }
    if (effect.kind === 'owners-control') {
      // Homeward Path (build 77): "Each player gains control of all creatures they own."
      const moves = game.players.flatMap(p => (p.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter || 'creature') && c.ownerId && c.ownerId !== p.playerId).map(c => [c.instanceId, c.ownerId]));
      for (const [id, owner] of moves) changeControl(game, id, owner, { bindings });
      notes.push(moves.length ? `${moves.length} creature${moves.length === 1 ? '' : 's'} go${moves.length === 1 ? 'es' : ''} back to ${moves.length === 1 ? 'its owner' : 'their owners'}.` : 'Every creature is already controlled by its owner.');
      continue;
    }
    if (effect.kind === 'gain-control') {
      const targetId = resolveBoundId(effect, bindings);
      changeControl(game, targetId, effect.controllerId || controllerId, { untilEndOfTurn: !!effect.untilEndOfTurn, bindings });
      if (effect.untap) {
        const hit = locateCardInGame(game, targetId);
        if (hit)
          hit.card.tapped = false;
      }
      if (effect.haste) {
        const hit = locateCardInGame(game, targetId);
        if (hit) {
          hit.card.temporaryEffects = hit.card.temporaryEffects || [];
          hit.card.temporaryEffects.push({ kind: 'keyword', keyword: 'Haste', enabled: true, expires: 'cleanup' });
        }
      }
      notes.push(`${cardName(game, locateCardInGame(game, targetId)?.card)} changes control${effect.untilEndOfTurn ? ' until end of turn' : ''}.`);
      continue;
    }
    if (effect.kind === 'scry') {
      const p = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.playerBind])[0] || controller;
      applyScry(game, p, effect, bindings, notes);
      continue;
    }
    if (effect.kind === 'suspect') {
      const id = effect.bind === 'sourceId' ? bindings.sourceId : effect.bind === 'lastTarget' ? (bindings.lastTargetId || bindings.target0 || [...(bindings.lastCreated || [])].pop()) /* b204C: "create a token and suspect it" (Stashed Skeleton) */ : bindings[effect.bind];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('Nothing is suspected.'); continue; }
      if (cannotSuspectB198A(game, hit.card)) { notes.push(`${cardName(game, hit.card)} can\u2019t become suspected.`); continue; }   // b198A
      hit.card.suspected = true;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []).filter(e => !e?.suspect),
        { kind: 'keyword', keyword: 'menace', enabled: true, suspect: true }, { kind: 'combat-restriction', restriction: 'cant-block', suspect: true }];
      notes.push(`${cardName(game, hit.card)} is suspected (menace, and it can\u2019t block).`);
      emit(bindings, { type: 'suspected', sourceId: hit.card.instanceId, controllerId });
      continue;
    }
    if (effect.kind === 'vote-branch' || effect.kind === 'vote-repeat') {
      const v = bindings.votes || {};
      if (effect.kind === 'vote-branch') {
        const win = Number(v[effect.win] || 0) > Number(v[effect.tieTo] || 0);
        notes.push(`The vote: ${Object.entries(v).map(([k, n]) => `${k} ${n}`).join(', ')}.`);
        notes.push(...applyEffectsUnsafe(game, controllerId, win ? effect.ifWin : effect.ifNot, bindings));
      } else for (let k = 0; k < Number(v[effect.option] || 0); k++) notes.push(...applyEffectsUnsafe(game, controllerId, effect.effects, bindings));
      continue;
    }
    if (effect.kind === 'surveil') {
      const p = targetPlayers(game, controllerId, effect.scope || 'you', effect.playerId || bindings[effect.playerBind])[0] || controller;
      applySurveil(game, p, effect, bindings, notes);
      continue;
    }
    if (effect.kind === 'shuffle') {
      shuffled(controller.deck.remainingLibrary);
      emit(bindings, { type: 'library-shuffled', playerId: controllerId, controllerId });   // b116C
      notes.push(`${controller.displayName} shuffles their library.`);
      continue;
    }
    if (effect.kind === 'proliferate') {
      applyProliferate(game, controller, effect, bindings, notes);
      continue;
    }
    if (effect.kind === 'counter-ability') {
      const i = (game.stack || []).findIndex(x => x.id === bindings[effect.bind]);
      if (i < 0 || !['ability', 'trigger'].includes(game.stack[i].kind)) { notes.push('The ability is no longer on the stack.'); continue; }
      const [obj] = game.stack.splice(i, 1);
      notes.push(`${obj.label || 'The ability'} is countered.`);
      continue;
    }
    if (effect.kind === 'counter-any') {
      const obj = (game.stack || []).find(x => x.id === (effect.stackId || bindings[effect.bind]));
      if (!obj) throw new Error('The targeted spell or ability is no longer on the stack.');
      notes.push(...applyEffectsUnsafe(game, controllerId, [{ ...effect, kind: obj.kind === 'spell' ? 'counter-spell' : 'counter-ability' }], bindings));
      continue;
    }
    if (effect.kind === 'counter-spell') {
      const stackId = effect.stackId || bindings[effect.bind];
      const i = (game.stack || []).findIndex(x => x.id === stackId);
      if (i < 0)
        throw new Error('The targeted spell is no longer on the stack.');
      if (game.stack[i].kind === 'spell' && (game.stack[i].cantBeCountered || /This spell can'?t be countered/i.test(String(definitionFor(game, game.stack[i].card)?.oracleText || '').replace(/Hellbent \u2014 [^\n]*/g, '').replace(/[^\n.]*\bIf [^\n]*?, this spell can'?t be countered[^\n]*/gi, '') /* batch 76 review: Banefire, Exquisite Firecraft, Dragonlord's Prerogative are conditional */ /* b186C: Demonfire's is conditional */) || uncounterableB186C(game, game.stack[i]) /* b186C: Demonfire hellbent */ || uncounterableB204B(game, game.stack[i]) /* b204B: Taigam */)) {
        notes.push(`${game.stack[i].label || cardName(game, game.stack[i].card)} can't be countered.`);
        continue;
      }
      const [obj] = game.stack.splice(i, 1);
      if (obj.kind !== 'spell')
        throw new Error('The chosen stack object is not a spell.');
      bindings.counteredManaValue = Number(definitionFor(game, obj.card)?.manaValue ?? definitionFor(game, obj.card)?.cmc ?? 0);   // Mana Drain
      if (!bindings.eventManaValue) bindings.eventManaValue = bindings.counteredManaValue;   // b122B: "Counter target spell. Create an X/X token, where X is that spell's mana value" (Mystic Genesis)
      const owner = ownerFor(game, obj.card, game.players.find(p => p.playerId === obj.controllerId));
      const where = effect.toHand && graveyardDestination(game, obj.card) !== 'exile' && !effect.exile ? 'hand' : effect.toTop || effect.toBottom ? 'library' : effect.exile || graveyardDestination(game, obj.card) === 'exile' ? 'exile' : 'graveyard';   // b128B: Memory Lapse ("put it on top of its owner's library instead")   // Force of Negation exiles it; so do "exile it instead" casts
      delete obj.card.exileInsteadOfGraveyard;
      obj.card.zone = where;
      obj.card.controllerId = owner.playerId;
      if (where === 'library') { if (effect.toBottom) owner.deck.remainingLibrary.push(obj.card); else owner.deck.remainingLibrary.unshift(obj.card); } else   // b138A: toBottom (Spell Crumple)
 owner.deck[where].push(obj.card);   // b128B
      notes.push(`${obj.label || cardName(game, obj.card)} is countered.`);
      if (where === 'exile') bindings.lastMoved = [obj.card.instanceId];   // "If it doesn't have suspend, it gains suspend" (Delay)
      if (where === 'exile' && effect.time) {
        obj.card.counters = { ...(obj.card.counters || {}), time: Number(obj.card.counters?.time || 0) + Number(effect.time) };
        if (effect.suspend) obj.card.suspended = true;
        notes.push(`It is exiled with ${effect.time} time counters${effect.suspend ? ' (suspended)' : ''}.`);
      }
      emit(bindings, { type: 'spell-countered', sourceId: obj.card.instanceId, definitionId: obj.card.definitionId, controllerId: obj.controllerId, byControllerId: controllerId });   // b116C: byControllerId = who controls the countering spell or ability
      continue;
    }
    if (effect.kind === 'copy-token') {
      const targetId = resolveBoundId(effect, bindings);
      const hit = locateCardInGame(game, targetId);
      if (!hit || (hit.zone !== 'battlefield' && !effect.anyZone))   // b194A: Ochre Jelly copies itself after it died
        throw new Error('Copy target is no longer on the battlefield.');
      const d = copyableDef(game, hit.card);
      const ex = effect.except || {};   // batch 27 review: copy riders
      let tl = d?.typeLine || 'Token';
      if (ex.nonlegendary) tl = tl.replace(/\bLegendary\s+/i, '');
      if (ex.legendary && !/\bLegendary\b/.test(tl)) tl = tl.replace(/^(Token\s+)?/, '$1Legendary ');   // b180A
      if (ex.artifact && !/\bArtifact\b/.test(tl)) tl = tl.replace(/^((?:Legendary\s+|Snow\s+)*)/i, '$1Artifact ');
      const kw = [...(d?.keywords || [])]; if (ex.haste && !kw.some(k => /^haste$/i.test(k))) kw.push('Haste');
      if (ex.b180Csubtype && !new RegExp(`\\b${ex.b180Csubtype}\\b`).test(tl)) tl = tl.includes('\u2014') ? `${tl} ${ex.b180Csubtype}` : `${tl} \u2014 ${ex.b180Csubtype}`;   // b180C: Mirror Room
      const r150 = ex.b150B ? copyRidersB150B(ex.b150B, tl, kw) : null;   // b150B: "except they're 3/3 Dragon creatures …, and they have flying"
      if (r150) tl = r150.typeLine;
      const token = makeToken(game, controller, { name: d?.name || 'Copy', typeLine: tl, oracleText: `${d?.oracleText || ''}${ex.extraText ? `\n${ex.extraText}` : ''}`, power: r150?.power ?? (effect.setPower !== undefined ? String(effect.setPower) : d?.power), toughness: r150?.toughness ?? (effect.setToughness !== undefined ? String(effect.setToughness) : d?.toughness), keywords: kw, colors: d?.colors || [], tapped: !!effect.tapped }, 0);
      token.madeByB207B = bindings.sourceId || null;   // b207B: Dance of Many exiles the token it made
      controller.deck.battlefield.push(token);
      bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
      emit(bindings, { type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
      emit(bindings, { type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
      notes.push(`${controller.displayName} creates a token copy of ${d?.name || 'the permanent'}.`);
      continue;
    }
    if (effect.kind === 'manual')
      throw new Error(`Guided resolution required: ${effect.text || 'Unsupported Oracle effect.'}`);
    throw new Error(`Unsupported tracked effect kind: ${effect.kind}`);
  }
  return notes;
}
// AV Effects + Triggers: effect packages are atomic. If any later effect in a
// multi-effect spell/ability fails validation, restore the complete pre-effect
// game state so a partially applied result can never leak into Guided play.
// Card definitions are large and never mutated by gameplay (tokens only add new ones), so
// snapshots leave them out and restoring keeps whatever definitions the game holds now.
export function snapshotGame(game) {
  const definitions = game.cardDefinitions;
  game.cardDefinitions = null;
  try {
    return structuredClone(game);
  }
  finally {
    game.cardDefinitions = definitions;
  }
}
export function restoreGameSnapshot(game, snapshot) {
  const definitions = game.cardDefinitions;
  for (const key of Object.keys(game))
    delete game[key];
  Object.assign(game, structuredClone(snapshot));
  game.cardDefinitions = definitions;
}
/** "if you control a creature with power 4 or greater", "if this artifact is tapped", "if it's not your turn". */
/** "you control six or more lands", "there are seven or more cards in your graveyard", "an opponent controls more lands
 * than you", "its power is 3 or greater", "you cast it" …: a condition test, or null if the wording is not understood. */
export function parseCondition(text) {
  const t = String(text || '').trim().replace(/\.$/, '');
  const counts = { another: 1, a: 1, an: 1, no: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, thirteen: 13, twenty: 20 };
  let m;
  if (/^(?:a card is exiled with (?:it|this [a-z]+)|there are cards exiled with (?:it|this [a-z]+))$/i.test(t)) return { test: 'has-linked' };
  if ((m = t.match(/^you control (\w+) or more lands with different names$/i))) return { test: 'distinct-lands', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  const sing = w => /plains$/i.test(w) ? w : w.replace(/s$/, '');
  if ((m = t.match(/^you control (a|an|no|(\w+) or more) (.+)$/i)) && parseSubject(sing(m[3]), null)) return { test: 'control', subject: sing(m[3]), min: m[2] ? (counts[m[2].toLowerCase()] ?? Number(m[2])) : 1, ...(/^no$/i.test(m[1]) ? { none: true } : {}) };
  if ((m = t.match(/^there are (\w+) or more cards in your graveyard$/i))) return { test: 'graveyard-count', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if (/^an opponent controls more lands than you$/i.test(t)) return { test: 'opponent-more-lands' };
  if (/^two or more of those creatures are attacking you/i.test(t)) return { test: 'always' };   // the trigger already checked it (Mangara)
  if (/^an opponent has more life than you$/i.test(t)) return { test: 'opponent-more-life' };
  if ((m = t.match(/^(?:its|that creature's) power is (\d+) or greater$/i))) return { test: 'event-power', min: Number(m[1]) };
  if ((m = t.match(/^you have (\d+) or more life$/i))) return { test: 'life', min: Number(m[1]) };
  if (/^you cast it$/i.test(t)) return { test: 'source-cast' };
  if (/^(?:it|this creature|this permanent) entered (?:the battlefield )?from your library or (?:was|were) cast from your library$/i.test(t)) return { test: 'entered-from-library' };   // Fblthp, the Lost
  if (/^a creature or planeswalker an opponent controlled was dealt excess damage this turn$/i.test(t)) return { test: 'opp-excess-damage' };   // Rith, Liberated Primeval
  if (/^its mana value is equal to the amount of unspent mana you have$/i.test(t)) return { test: 'mv-equals-pool' };   // Glissa Sunseeker
  if (/^you have an enduring story$/i.test(t)) return { test: 'enduring-story' };
  if (/^it doesn'?t have the same name as another creature you control or a creature card in your graveyard$/i.test(t)) return { test: 'unique-name' };
  if ((m = t.match(/^(?:it'?s|that creature is) (?:a|an) ([A-Z][a-z]+)$/))) return { test: 'it-is', type: m[1], bind: 'lastTarget' };
  if (/^you control the artifact with the greatest mana value or tied for the greatest mana value$/i.test(t)) return { test: 'greatest-artifact-mv' };
  if ((m = t.match(/^an opponent cast (\w+) or more spells this turn$/i))) return { test: 'opponent-spells', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if ((m = t.match(/^there are (\w+) or more creatures on the battlefield$/i))) return { test: 'creatures-total', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if (/^you win the flip$/i.test(t)) return { test: 'coin', won: true };
  if (/^you lose the flip$/i.test(t)) return { test: 'coin', won: false };
  if (/^an opponent lost life this turn$/i.test(t)) return { test: 'opponent-lost-life' };
  if (/^you win(?: the clash)?$/i.test(t)) return { test: 'clash-won' };
  if ((m = t.match(/^there are (\w+) or more instant and\/or sorcery cards in your graveyard$/i))) return { test: 'grave-instants', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if (/^it'?s your turn$/i.test(t)) return { test: 'your-turn' };
  if (/^it'?s not your turn$/i.test(t)) return { test: 'not-your-turn' };
  if (/^a creature died this turn$/i.test(t)) return { test: 'creature-died' };
  if ((m = t.match(/^there are (\w+) or more ([a-z+\/-]+) counters on (?:this (?:creature|permanent|artifact|enchantment)|it)$/i))) return { test: 'source-counter-count', counter: m[2].toLowerCase(), min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if ((m = t.match(/^(\w+) or more creatures died this turn$/i))) return { test: 'creatures-died', min: counts[m[1].toLowerCase()] ?? Number(m[1]) };
  if ((m = t.match(/^you have (\w+) or more cards in (?:your )?hand$/i))) return { test: 'hand-at-least', n: counts[m[1].toLowerCase()] ?? numberFromText(m[1]) ?? Number(m[1]) };
  if (/^(?:that player|they) (?:has|have) no cards in (?:their )?hand$/i.test(t)) return { test: 'player-hand-empty' };
  if (/^no cards are in that graveyard$/i.test(t)) return { test: 'player-graveyard-empty' };
  if ((m = t.match(/^you have exactly (\w+) cards in (?:your )?hand$/i))) return { test: 'hand-exact', n: counts[m[1].toLowerCase()] ?? numberFromText(m[1]) ?? Number(m[1]) };
  if ((m = t.match(/^you gained (?:life|(\w+) or more life) this turn$/i))) return { test: 'gained-life', min: m[1] ? (counts[m[1].toLowerCase()] ?? Number(m[1])) : 1 };
  if ((m = t.match(/^(an opponent|that player) controls more (creatures|lands|artifacts|enchantments) than you$/i))) return { test: 'more-than-you', who: /that/i.test(m[1]) ? 'event' : 'any', filter: m[2].replace(/s$/, '').toLowerCase() };
  return parseConditionB189B(t) || parseConditionB176B(t) || parseConditionB142A(t) || parseConditionB138B(t) || parseConditionB137B(t) || parseConditionB136C(t) || parseConditionB49(t) || parseConditionB110(t) || parseConditionB112(t) || parseConditionB113(t) || parseConditionB114(t) || parseConditionB116C(t) || parseConditionB119B(t) || parseConditionB126C(t) || parseConditionB129A(t) || parseConditionB129B(t) || parseConditionB129C(t) || parseConditionB130A(t) || parseConditionB130B(t) || parseConditionB131A(t) || parseConditionB131C(t) || parseConditionB132B(t) || parseConditionB135C(t) || parseConditionB184A(t) || parseConditionB185C(t) || parseConditionB191B(t);   // b135C; b132B; b131A; b131C; b116C; b126C; b129A; b129B; b129C; b130A; b130B
}
/** An intervening "if" (CR 603.4): a trigger whose whole effect is one condition on the game state checks it when it would go on the stack; true when it must be dropped. */
const INTERVENING = /^(?:b110-(?:amount|mana-from|left-graveyard|event-mv|event-damage|control-or-gy|monarch|source-here|cost-discarded|hand-at-most|gy-type|gy-types|kick-count|source-counters|card-flag)|b49-color-spent)$/;
export function interveningIfFails(game, controllerId, effects, bindings) {
  const fx = (effects || []).filter(e => e.kind !== 'set-x'), first = fx[0];
  if (!first || first.noIv /* b124A: "… unless …" is checked as it resolves */ || first.kind !== 'condition' || first.skip < fx.length - 1 || !(INTERVENING.test(first.test || '') || (first.iv && /^b(?:11[34]|129C|131A|133C|136A|137B|140B|143C|147C|154C|158B|159B|163C|180C|184A|185C|189B|191B|200A|202B|214C|215C)-/.test(first.test || '')))) return false;
  const holds = conditionHolds(game, controllerId, first, bindings);
  return first.negate ? !!holds : !holds;
}
export function checkCondition(game, controllerId, text, bindings = {}) { const c = parseCondition(text); return c ? conditionHolds(game, controllerId, c, bindings) : null; }
export function conditionHolds(game, controllerId, effect, bindings) {
  const me = game.players.find(p => p.playerId === controllerId);
  { const v = conditionHoldsB214C(game, effect); if (v !== undefined) return v; }   // b214C
  { const v = conditionHoldsB215C(game, controllerId, effect); if (v !== undefined) return v; }   // b215C
  { const v = conditionHoldsB200A(game, controllerId, effect); if (v !== undefined) return v; }   // b200A
  { const v = conditionHoldsB202B(game, controllerId, effect); if (v !== undefined) return v; }   // b202B
  const b189B = conditionHoldsB189B(game, controllerId, effect, bindings);   // b189B
  if (b189B !== undefined) return b189B;
  { const v = conditionHoldsB191B(game, controllerId, effect, bindings); if (v !== undefined) return v; }   // b191B
  const b185C = conditionHoldsB185C(game, controllerId, effect);   // b185C
  if (b185C !== undefined) return b185C;
  const b184A = conditionHoldsB184A(game, controllerId, effect, bindings);   // b184A
  if (b184A !== undefined) return b184A;
  { const v = conditionHoldsB202A(game, controllerId, effect, bindings); if (v !== undefined) return v; }   // b202A
  if (effect.test === 'has-linked') return exiledWith(game, bindings.sourceId).length > 0;
  if (effect.test === 'distinct-lands') return new Set((me?.deck?.battlefield || []).filter(c => /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).map(c => definitionFor(game, c)?.name)).size >= (effect.min || 1);
  if (effect.test === 'graveyard-count') return (me?.deck?.graveyard || []).length >= (effect.min || 1);
  if (effect.test === 'gained-life') { const g = game.gainedLifeTurn?.[controllerId]; return !!g && g.turn === game.turnNumber && g.n >= (effect.min || 1); }
  if (effect.test === 'more-than-you') { const n = p => (p?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, effect.filter)).length; const them = effect.who === 'event' ? game.players.filter(p => p.playerId === bindings.eventPlayer) : game.players.filter(p => !p.eliminated && p.playerId !== controllerId); return them.some(p => n(p) > n(me)); }
  if (effect.test === 'source-counter-count') return Number(locateCardInGame(game, bindings.sourceId)?.card?.counters?.[effect.counter] || 0) >= effect.min;
  if (effect.test === 'creatures-died') return game.creaturesDied?.turn === game.turnNumber && Number(game.creaturesDied.n || 0) >= effect.min;
  if (effect.test === 'hand-at-least') return (me?.deck?.hand || []).length >= effect.n;
  if (effect.test === 'player-hand-empty' || effect.test === 'player-graveyard-empty') {
    // "that player" / "that graveyard": the player chosen earlier, or the owner of the card chosen from a graveyard.
    const card = ['grave0', 'target0'].map(k => bindings[k]).find(Boolean), owner = card && locateCardInGame(game, card)?.card?.ownerId;
    const pid = bindings.player0 || owner || bindings.eventPlayer, p = game.players.find(x => x.playerId === pid);
    return !!p && !(effect.test === 'player-hand-empty' ? p.deck.hand : p.deck.graveyard).length;
  }
  if (effect.test === 'hand-exact') return (me?.deck?.hand || []).length === effect.n;   // Triskaidekaphile
  if (effect.test === 'library-empty') return !(me?.deck?.remainingLibrary || []).length;   // Jace, Wielder of Mysteries (build 77)
  if (effect.test === 'destroyed-this-way') return !!(bindings.lastMoved || []).length;
  if (effect.test === 'opponent-more-lands') { const n = p => (p.deck?.battlefield || []).filter(c => /\bLand\b/.test(definitionFor(game, c)?.typeLine || '')).length; return game.players.some(p => !p.eliminated && p.playerId !== controllerId && n(p) > n(me)); }
  if (effect.test === 'opponent-more-life') return game.players.some(p => !p.eliminated && p.playerId !== controllerId && Number(p.life || 0) > Number(me?.life || 0));
  if (effect.test === 'event-power') { const h = locateCardInGame(game, bindings.eventCard || bindings.sourceId); return !!h && effectivePower(h.card, definitionFor(game, h.card), game) >= (effect.min || 0); }
  if (effect.test === 'life') return Number(me?.life || 0) >= (effect.min || 0);
  // "When you discard a nonland card this way": the card just discarded.
  if (effect.test === 'discarded-nonland') { const id = (bindings.discardedCards || []).slice(-1)[0], h = id && locateCardInGame(game, id); return !!h && !/\bLand\b/.test(definitionFor(game, h.card)?.typeLine || ''); }
  if (effect.test === 'opp-excess-damage') return game.turnTally?.turn === Number(game.turnNumber || 0) && (game.turnTally.excess || []).some(x => x.controllerId !== controllerId);
  if (effect.test === 'mv-equals-pool') {
    const id = ['target0', 'lastTarget', 'eventCard'].map(k => bindings[k]).find(Boolean), h = id && locateCardInGame(game, id), d = h && definitionFor(game, h.card);
    const pool = Object.values(me?.mana?.floating || {}).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
    return !!d && Number(d.manaValue ?? d.cmc ?? 0) === pool;
  }
  if (effect.test === 'discarded-any') return (bindings.discardedCards || []).length > 0;
  // Storied: three artifacts, legendary permanents and/or Sagas give "an enduring story for the rest of the game".
  if (effect.test === 'enduring-story') {
    if (me && !me.enduringStory && (me.deck?.battlefield || []).filter(c => /\bArtifact\b|\bSaga\b|\bLegendary\b/.test(definitionFor(game, c)?.typeLine || '')).length >= 3) me.enduringStory = true;
    return !!me?.enduringStory;
  }
  if (effect.test === 'unique-name') { const h = locateCardInGame(game, bindings.eventCard); const n = h && definitionFor(game, h.card)?.name; return !!n && !(me?.deck?.battlefield || []).some(c => c.instanceId !== h.card.instanceId && /Creature/.test(definitionFor(game, c)?.typeLine || '') && definitionFor(game, c)?.name === n) && !(me?.deck?.graveyard || []).some(c => /Creature/.test(definitionFor(game, c)?.typeLine || '') && definitionFor(game, c)?.name === n); }
  if (effect.test === 'entered-from-library') { const h = locateCardInGame(game, bindings.sourceId); return h?.card?.enteredFrom === 'library' || h?.card?.castFromZone === 'library'; }
  if (effect.test === 'source-cast') { const h = locateCardInGame(game, bindings.sourceId); return !!h?.card?.castMode || !!h?.card?.wasCast; }
  if (effect.test === 'control') {
    const subject = parseSubject(effect.subject, null);
    if (!subject || !me) return false;
    const row = { card: { instanceId: bindings.sourceId || 'none' }, player: me };
    const n = (me.deck?.battlefield || []).filter(c => subjectMatches(game, row, { ...subject, controller: null }, c, definitionFor(game, c), controllerId)).length;
    return effect.none ? n === 0 : n >= (effect.min || 1);
  }
  if (effect.test === 'chosen') return bindings[effect.bind] === true;
  if (effect.test === 'source-untapped') { const c = locateCardInGame(game, bindings.sourceId)?.card; return !!c && !c.tapped; }
  if (effect.test === 'control-commander') return (me?.deck?.battlefield || []).some(c => !c.token && (me.commanders || []).some(k => k.cardId === c.definitionId));
  if (effect.test === 'creature-died') return game.creatureDiedTurn === game.turnNumber;
  if (effect.test === 'source-tapped') return !!locateCardInGame(game, bindings.sourceId)?.card?.tapped;
  if (effect.test === 'not-your-turn') return game.activePlayerId !== controllerId;
  if (effect.test === 'it-is') { const h = locateCardInGame(game, bindings[effect.bind] || bindings.lastMoved || bindings.eventCard || bindings.thatCard); return !!h && new RegExp(`\\b${effect.type}\\b`).test(definitionFor(game, h.card)?.typeLine || ''); }
  if (effect.test === 'greatest-artifact-mv') {
    const mv = c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0), art = c => /\bArtifact\b/.test(definitionFor(game, c)?.typeLine || '');
    const all = game.players.filter(p => !p.eliminated).flatMap(p => (p.deck?.battlefield || []).filter(art));
    const mine = (me?.deck?.battlefield || []).filter(art);
    return mine.length > 0 && Math.max(...mine.map(mv)) >= Math.max(...all.map(mv));
  }
  if (effect.test === 'opponent-spells') return game.players.some(p => p.playerId !== controllerId && Number(p.counters?.spellsCastThisTurn || 0) >= effect.min);
  if (effect.test === 'creatures-total') return game.players.filter(p => !p.eliminated).reduce((n, p) => n + (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')).length, 0) >= effect.min;
  if (effect.test === 'coin') return !!bindings.coinWon === effect.won;
  if (effect.test === 'opponent-lost-life') return game.players.some(p => p.playerId !== controllerId && game.lostLifeTurn?.[p.playerId] === game.turnNumber);
  if (effect.test === 'done') return !bindings.__notDone;
  if (effect.test === 'clash-won') return !!bindings.clashWon;
  if (effect.test === 'grave-instants') return (me?.deck?.graveyard || []).filter(c => /\b(?:Instant|Sorcery)\b/.test(definitionFor(game, c)?.typeLine || '')).length >= effect.min;
  if (effect.test === 'your-turn') return game.activePlayerId === controllerId;
  if (effect.test === 'x-ge-library') return Number(bindings.X || 0) >= Number(me?.deck?.remainingLibrary?.length || 0);
  if (effect.test === 'last-turn-spells') { const s = game.lastTurnSpells || { total: 0, most: 0 }; return effect.none ? s.total === 0 : s.most >= (effect.atLeast || 2); }
  const b49 = conditionHoldsB49(game, controllerId, effect, bindings);
  if (b49 !== undefined) return b49;
  const b110 = conditionHoldsB110(game, controllerId, effect, bindings);
  if (b110 !== undefined) return b110;
  const b112 = conditionHoldsB112(game, controllerId, effect, bindings);
  if (b112 !== undefined) return b112;
  const b113 = conditionHoldsB113(game, controllerId, effect, bindings);
  if (b113 !== undefined) return b113;
  const b120B = conditionHoldsB120B(game, controllerId, effect, bindings);   // b120B
  if (b120B !== undefined) return b120B;
  const b129B = conditionHoldsB129B(game, controllerId, effect);   // b129B
  if (b129B !== undefined) return b129B;
  const b114 = conditionHoldsB114(game, controllerId, effect, bindings);
  if (b114 !== undefined) return b114;
  const b116 = conditionHoldsB116C(game, controllerId, effect, bindings, locateCardInGame);   // b116C
  if (b116 !== undefined) return b116;
  const b135B = conditionHoldsB135B(game, controllerId, effect, bindings);   // b135B
  if (b135B !== undefined) return b135B;
  const b138 = conditionHoldsB138B(game, controllerId, effect, bindings);   // b138B
  if (b138 !== undefined) return b138;
  const b137C = conditionHoldsB137C(game, controllerId, effect, bindings);   // b137C
  if (b137C !== undefined) return b137C;
  const b139C = conditionHoldsB139C(game, controllerId, effect, bindings);   // b139C
  if (b139C !== undefined) return b139C;
  const b138C = conditionHoldsB138C(game, controllerId, effect, bindings);   // b138C
  if (b138C !== undefined) return b138C;
  const b149B = conditionHoldsB149B(game, controllerId, effect, bindings);   // b149B
  if (b149B !== undefined) return b149B;
  const b137B = conditionHoldsB137B(game, controllerId, effect, bindings);   // b137B
  if (b137B !== undefined) return b137B;
  const b136C = conditionHoldsB136C(game, controllerId, effect, bindings);   // b136C
  if (b136C !== undefined) return b136C;
  const b135C = conditionHoldsB135C(game, controllerId, effect, bindings);   // b135C
  if (b135C !== undefined) return b135C;
  const b134C = conditionHoldsB134C(game, controllerId, effect, bindings);   // b134C
  if (b134C !== undefined) return b134C;
  const b140B = conditionHoldsB140B(game, controllerId, effect, bindings);   // b140B
  if (b140B !== undefined) return b140B;
  const b143B = conditionHoldsB143B(game, controllerId, effect, bindings);   // b143B
  if (b143B !== undefined) return b143B;
  const b142A = conditionHoldsB142A(game, controllerId, effect);   // b142A
  if (b142A !== undefined) return b142A;
  const b154C = conditionHoldsB154C(game, controllerId, effect, bindings);   // b154C
  if (b154C !== undefined) return b154C;
  const b155A = conditionHoldsB155A(game, controllerId, effect, bindings);   // b155A
  if (b155A !== undefined) return b155A;
  const b156A = conditionHoldsB156A(game, controllerId, effect, bindings);   // b156A
  if (b156A !== undefined) return b156A;
  const b172B = conditionHoldsB172B(game, controllerId, effect);   // b172B
  if (b172B !== undefined) return b172B;
  const b163C = conditionHoldsB163C(game, controllerId, effect, bindings);   // b163C
  if (b163C !== undefined) return b163C;
  const b159A = conditionHoldsB159A(game, controllerId, effect, bindings);   // b159A
  if (b159A !== undefined) return b159A;
  const b158B = conditionHoldsB158B(game, controllerId, effect, bindings);   // b158B
  if (b158B !== undefined) return b158B;
  const b159B = conditionHoldsB159B(game, controllerId, effect);   // b159B
  if (b159B !== undefined) return b159B;
  const b153A = conditionHoldsB153A(game, controllerId, effect, bindings);   // b153A
  if (b153A !== undefined) return b153A;
  const b151A = conditionHoldsB151A(game, controllerId, effect, bindings);   // b151A
  if (b151A !== undefined) return b151A;
  const b150C = conditionHoldsB150C(game, controllerId, effect, bindings);   // b150C
  if (b150C !== undefined) return b150C;
  const b151C = conditionHoldsB151C(game, controllerId, effect, bindings);   // b151C
  if (b151C !== undefined) return b151C;
  const b153B = conditionHoldsB153B(game, controllerId, effect, bindings);   // b153B
  if (b153B !== undefined) return b153B;
  const b163B = conditionHoldsB163B(game, controllerId, effect, bindings);   // b163B
  if (b163B !== undefined) return b163B;
  const b149C = conditionHoldsB149C(game, controllerId, effect, bindings);   // b149C
  if (b149C !== undefined) return b149C;
  const b147C = conditionHoldsB147C(game, controllerId, effect, bindings);   // b147C
  if (b147C !== undefined) return b147C;
  const b143C = conditionHoldsB143C(game, controllerId, effect, bindings);   // b143C
  if (b143C !== undefined) return b143C;
  const b142C = conditionHoldsB142C(game, controllerId, effect, bindings);   // b142C
  if (b142C !== undefined) return b142C;
  const b141C = conditionHoldsB141C(game, controllerId, effect, bindings);   // b141C
  if (b141C !== undefined) return b141C;
  const b139A = conditionHoldsB139A(game, controllerId, effect, bindings);   // b139A
  if (b139A !== undefined) return b139A;
  const b169 = conditionHoldsB169A(game, controllerId, effect, bindings);   // b169A
  if (b169 !== undefined) return b169;
  const b168 = conditionHoldsB168B(game, controllerId, effect, bindings);   // b168B
  if (b168 !== undefined) return b168;
  const b138A = conditionHoldsB138A(game, controllerId, effect);   // b138A
  if (b138A !== undefined) return b138A;
  const b137 = conditionHoldsB137A(game, controllerId, effect, bindings);   // b137A
  if (b137 !== undefined) return b137;
  const b136 = conditionHoldsB136A(game, controllerId, effect, bindings);   // b136A
  if (b136 !== undefined) return b136;
  const b135 = conditionHoldsB135A(game, controllerId, effect, bindings);   // b135A
  if (b135 !== undefined) return b135;
  const b134 = conditionHoldsB134A(game, controllerId, effect, bindings);   // b134A
  if (b134 !== undefined) return b134;
  if (effect.test === 'b145A-power-less') return conditionHoldsB145A(game, controllerId, effect, bindings);   // b145A
  const b133C = conditionHoldsB133C(game, controllerId, effect, bindings);   // b133C
  if (b133C !== undefined) return b133C;
  const b179C = conditionHoldsB179C(game, controllerId, effect, bindings);   // b179C
  if (b179C !== undefined) return b179C;
  if (effect.test === 'b180C-died-counter') return Number(bindings.eventCounters?.[effect.counter] || 0) > 0;   // b180C: Blowfly Infestation (the counters it died with)
  const b178C = conditionHoldsB178C(game, controllerId, effect, bindings);   // b178C
  if (b178C !== undefined) return b178C;
  const b176B = conditionHoldsB176B(game, controllerId, effect, bindings);   // b176B
  if (b176B !== undefined) return b176B;
  const b119B = conditionHoldsB119B(game, controllerId, effect, bindings);   // b119B
  if (b119B !== undefined) return b119B;
  const b126C = conditionHoldsB126C(game, controllerId, effect, bindings);   // b126C
  if (b126C !== undefined) return b126C;
  const b129A = conditionHoldsB129A(game, controllerId, effect, bindings);   // b129A
  if (b129A !== undefined) return b129A;
  if (effect.test === 'b131C-diff-names') return conditionHoldsB131C(game, controllerId, effect);   // b131C
  if (typeof effect.test === 'string' && effect.test.startsWith('b133A-')) return conditionHoldsB133A(game, controllerId, effect, bindings);   // b133A
  if (typeof effect.test === 'string' && effect.test.startsWith('b132B-')) return conditionHoldsB132B(game, controllerId, effect, bindings);   // b132B
  if (typeof effect.test === 'string' && effect.test.startsWith('b133B-')) return conditionHoldsB133B(game, controllerId, effect, bindings);   // b133B
  if (effect.test === 'b130A-not-entered' || effect.test === 'b130A-greatest-toughness') return conditionHoldsB130A(game, controllerId, effect, bindings);   // b130A
  const b129C = conditionHoldsB129C(game, controllerId, effect, bindings);   // b129C
  if (b129C !== undefined) return b129C;
  const b131A = conditionHoldsB131A(game, controllerId, effect, bindings);   // b131A
  if (b131A !== undefined) return b131A;
  const b130B = conditionHoldsB130B(game, controllerId, effect, bindings);   // b130B
  if (b130B !== undefined) return b130B;
  return true;
}
export function applyEffects(game, controllerId, effects = [], bindings = {}) {
  const snapshot = snapshotGame(game);
  try {
    return applyEffectsUnsafe(game, controllerId, effects, bindings);
  }
  catch (error) {
    restoreGameSnapshot(game, snapshot);
    throw error;
  }
}
/** Counting phrases with their own meaning (build 101). The phrase is lower case; returns an amount or null. */
function knownCountPhrase(p) {
  let m;
  // "burden counter on The One Ring", "+1/+1 counters on this creature": counters on the source (its last known
  // counters when it has left the battlefield, as in "When this creature dies, … for each +1/+1 counter on it").
  if ((m = p.match(/^([+-]\d+\/[+-]\d+|[a-z]+) counters? on (this [a-z]+|[a-z' ,-]+)$/)) && !/^(?:it|each|all|target|that|those|enchanted|equipped|creatures?|permanents?|lands?|artifacts?)\b/.test(m[2]) && !/ you control| among | and |\bcontrols?\b/.test(m[2]))
    return { kind: 'b101-source-counters', counter: m[1] };
  // "… for each +1/+1 counter on it" / "the number of counters on it": the trigger's own card, or the card the trigger is about.
  if ((m = p.match(/^(?:([+-]\d+\/[+-]\d+|[a-z]+) )?counters? on it$/))) return { kind: 'b101-source-counters', counter: m[1] || '*', it: true };
  // Distant Melody: "each permanent you control of that type" (the creature type just chosen).
  if ((m = p.match(/^(permanent|creature)s? you control of (?:that|the chosen) type$/))) return { kind: 'b101-chosen-type', filter: m[1] };
  // Shared Animosity: "each other attacking creature that shares a creature type with it".
  if (/^other attacking creatures? that shares? a creature type with it$/.test(p)) return { kind: 'b101-attackers-sharing' };
  if (/^basic land types? among lands you control$/.test(p)) return { kind: 'b101-domain' };
  if (/^colors? among permanents you control$/.test(p)) return { kind: 'b101-colors' };
  if (/^card types? among cards in your graveyard$/.test(p)) return { kind: 'b101-grave-types' };
  if (/^instant and(?:\/or)? sorcery cards? in your graveyard$/.test(p)) return { kind: 'count', zone: 'graveyard', filter: 'instant or sorcery' };
  if (/^creatures? that died this turn$/.test(p)) return { kind: 'died-this-turn' };
  if ((m = p.match(/^(other )?attacking ([a-z]+?)s?( you control)?$/)) && m[2] !== 'creature' && /^[a-z]+$/.test(m[2])) return { kind: 'count', zone: 'battlefield', filter: `creature|attacking|subtype:${singularNoun(m[2])}`, all: true, ...(m[1] ? { minus: 1 } : {}) };
  if ((m = p.match(/^(other )?attacking creatures?( you control)?$/))) return { kind: 'count', zone: 'battlefield', filter: 'creature|attacking', all: true, ...(m[1] ? { minus: 1 } : {}) };
  if ((m = p.match(/^(tapped|untapped) ([a-z]+?)s? you control$/)) && filterFromNoun(m[2])) return { kind: 'count', zone: 'battlefield', filter: `${filterFromNoun(m[2])}|${m[1]}` };
  if ((m = p.match(/^creatures? you control with (flying|defender|reach|trample|haste|vigilance|deathtouch|lifelink|menace|first strike|double strike)$/))) return { kind: 'count', zone: 'battlefield', filter: `creature|keyword:${m[1]}` };
  if ((m = p.match(/^([a-z]+) cards? in your graveyard$/)) && !['basic', 'other', 'those', 'the', 'nonland', 'noncreature', 'permanent', 'instant', 'sorcery', 'historic', 'legendary'].includes(m[1])) return { kind: 'count', zone: 'graveyard', filter: `subtype:${singularNoun(m[1])}` };
  if ((m = p.match(/^(instant|sorcery) cards? in your graveyard$/))) return { kind: 'count', zone: 'graveyard', filter: m[1] };
  // The general reader (amounts-b101.js). A count about "that player" needs the caller to say who (the "where X is" reader does).
  const general = parseCountB101(p);
  return general && !amountNeedsPlayerB101(general) ? general : null;
}
function countExprFromPhrase(phrase) {
  const s = String(phrase || '').toLowerCase();
  if (!/graveyard|hand|library|opponent|player/.test(s) && /\bwith\b|that entered|nontoken|\bgreen|\bwhite|\bblue|\bblack|\bred\b/.test(s)) {
    const f = filterFromNoun(s);
    if (f) return { kind: 'count', zone: 'battlefield', filter: f };
  }
  // Only a phrase that is fully understood is counted; anything else is left for the player (null).
  const plain = s.trim().replace(/\.$/, '').replace(/ as you (?:activate this ability|cast this spell)$/, '');
  if (!/^(?:(?:basic |nonbasic )?(?:lands?|creatures?|artifacts?|enchantments?|planeswalkers?|permanents?)(?: cards?)?(?: (?:you control|in your (?:graveyard|hand|library)))?|cards? in your (?:graveyard|hand|library))$/.test(plain)) {
    const known = knownCountPhrase(plain);
    if (known) return known;
    const mine = plain.match(/^([a-z' -]+?) you control$/), every = plain.match(/^([a-z' -]+?) on the battlefield$/);
    const f = (mine || every) && !/\b(?:and|or|other|counters?|cards?)\b/.test((mine || every)[1]) ? filterFromNoun((mine || every)[1]) : null;
    return f ? { kind: 'count', zone: 'battlefield', filter: f, ...(every ? { all: true } : {}) } : null;
  }
  let zone = 'battlefield', filter = 'card';
  if (/in your graveyard/.test(s))
    zone = 'graveyard';
  else if (/in your hand/.test(s))
    zone = 'hand';
  else if (/in your library/.test(s))
    zone = 'library';
  if (/basic land/.test(s))
    filter = 'basic land';
  else if (/creature/.test(s))
    filter = 'creature';
  else if (/artifact/.test(s))
    filter = 'artifact';
  else if (/enchantment/.test(s))
    filter = 'enchantment';
  else if (/planeswalker/.test(s))
    filter = 'planeswalker';
  else if (/land/.test(s))
    filter = 'land';
  else if (/permanent/.test(s))
    filter = 'permanent';
  return { kind: 'count', zone, filter };
}
/** "where X is …": the amount, counted as it resolves. */
export function whereXExpr(phrase) {
  const p = String(phrase || '').trim();
  return /devotion/i.test(p) ? { kind: 'devotion', color: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[p.split(' ').pop().toLowerCase()] }
    : /'?s power$/i.test(p) && !/^(?:twice|half|double|(?:\d+|two|three|four|five) times|(?:one )?(?:plus|minus)|[^']* plus|[^']* minus)\b/i.test(p) ? { kind: 'source-power' }   // b122B: "three times this creature's power" (Rootwire Amalgam) is not its power
    : /^the number of (.+?) on the battlefield$/i.test(p) ? { kind: 'count', zone: 'battlefield', filter: filterFromNoun(p.replace(/^the number of /i, '')) || 'creature', all: true }
    : /^the number of /i.test(p) && filterFromNoun(p.replace(/^the number of /i, '')) && !/graveyard|hand|library/i.test(p) ? { kind: 'count', zone: 'battlefield', filter: filterFromNoun(p.replace(/^the number of /i, '')) }
    : /^that spell'?s mana value$/i.test(p) ? { kind: 'binding', bind: 'eventManaValue' }
    : (amountExpr(p) ?? (m => (m && !amountNeedsPlayerB101(m) ? m : null))(parseAmountB101(p)));
}
function amountExpr(text) {
  const s = String(text || '').trim();
  const literal = numberFromText(s);
  if (literal != null)
    return literal;
  if (/^X$/i.test(s))
    return 'X';
  if (/^the number of opponents you have$/i.test(s))
    return { kind: 'opponents' };
  let m = s.match(/^the number of (.+)$/i);
  if (m)
    return countExprFromPhrase(m[1]);
  // batch 71 review: greatestStat reads only your battlefield, so only "among creatures you control" (Szat's Will, Shadowgrange Archfiend, Discerning Taste read your best creature instead of the exiled / sacrificed / milled cards)
  m = s.match(/^the greatest (power|toughness) among (.+)$/i);
  if (m && !/^(?:other )?(?:creatures|permanents) you control(?:led)?(?: as you (?:cast this spell|activate this ability))?\.?$/i.test(m[2].trim()))
    return null;   // callers fall back to parseAmountB101, which reads other groups and zones
  if (m && /^other /i.test(m[2].trim()))
    return { kind: `greatest-${m[1].toLowerCase()}`, filter: /creature/i.test(m[2]) ? 'creature' : 'permanent', other: true };   // Bighorner Rancher, Flourishing Hunter: not counting itself
  m = s.match(/^the greatest power among (.+)$/i);
  if (m)
    return { kind: 'greatest-power', filter: /creature/i.test(m[1]) ? 'creature' : 'permanent' };
  m = s.match(/^the greatest toughness among (.+)$/i);
  if (m)
    return { kind: 'greatest-toughness', filter: /creature/i.test(m[1]) ? 'creature' : 'permanent' };
  m = s.match(/^your life total$/i);
  if (m)
    return { kind: 'life-total' };
  m = s.match(/^the number of opponents you have$/i);
  if (m)
    return { kind: 'opponents' };
  return null;
}
function parseAmountPhrase(phrase) {
  const s = String(phrase || '').trim();
  const m = s.match(/^(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|X|the number of .+|the greatest power among .+|the greatest toughness among .+)/i);
  if (!m)
    return null;
  return amountExpr(m[1]);
}
function scopeFromSubject(subject = 'you') {
  const s = String(subject).toLowerCase();
  if (s.includes('each opponent'))
    return 'each-opponent';
  if (s.includes('each player'))
    return 'each-player';
  if (s.includes('all players'))
    return 'all-players';
  if (s.includes('target opponent'))
    return 'target-opponent';
  if (s.includes('target player'))
    return 'target-player';
  return 'you';
}
function targetRequirement(requirements, scope, label, extra = {}) { const bind = `target${requirements.length}`; requirements.push({ kind: 'target', bind, scope, label: label || scope, ...extra }); return bind; }
function playerRequirement(requirements, scope, label) { const bind = `player${requirements.length}`; requirements.push({ kind: 'player', bind, scope, label: label || scope }); return bind; }
function cardSelectionRequirement(requirements, { scope = 'you', filter = 'permanent', amount = 1, label = 'Choose permanent', playerBind = null } = {}) { const bind = `cards${requirements.length}`; requirements.push({ kind: 'card-selection', bind, scope, filter, amount, playerBind, label }); return bind; }
function normalizeClause(clause) { return String(clause || '').replace(/^•\s*/, '').replace(/\s+/g, ' ').trim(); }
function splitSentences(raw) {
  // Keep modal bullets as independent clauses; avoid splitting decimal-like content.
  // "When you do, …" (a reflexive trigger after "you may pay …") works like "If you do, …".
  return cleanOracle(raw).split(/\n+|(?<=\.)\s+(?=[A-Z])|(?<=\.")\s+(?=[A-Z])/).map(normalizeClause).filter(Boolean).map(c => c.replace(/^When you do,/i, 'If you do,'));
}
function stripReminderText(text) { return String(text || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim(); }
// A target description that swallowed the rest of the sentence ("target opponent and you gain 4 life", "target
// creature gets +1/+0 until end of turn and") was not understood: the sentence is tried again in two halves, or left
// for the player.
// Build 110: a limit in a target description the target choice cannot enforce ("with power less than the number of …"). Limits against the
// source's own power or toughness ("less than or equal to this creature's power") are enforced by requirements.js.
function unenforceableLimit(scope) {
  const t = String(scope || '').toLowerCase();
  for (const m of t.matchAll(/\bwith (?:mana value|power|toughness) (?:less|greater) than/g)) {
    const L = limitOf(t.slice(m.index));
    if (!L || (L.expr.kind === 'binding' && !['eventManaValue', 'costCount'].includes(L.expr.bind)) || ((L.expr.that || L.expr.it) && L.expr.kind !== 'b101-source-counters') || L.expr.who === 'ref') return true;   // 'ref': another player chosen in the same sentence, not known while choosing
  }
  return false;
}
/** "with power less than or equal to <amount>" in a target description: the stat, direction and the amount (this creature's power, the number of Islands you control, your life total …). */
export function limitOf(text) {
  const low = String(text || '').toLowerCase();
  // "… less than the number of cards in your graveyard": the graveyard belongs to the amount (tried first); otherwise "… from a graveyard" is where the target card is.
  let m = low.match(/^with (mana value|power|toughness) (less|greater) than( or equal to)? (the number of .+? (?:in|from) (?:your|a|an opponent'?s) graveyard)(?: (?:and|can't|gains?|gets?)\b.*)?$/);
  if (m && !parseAmountB101(m[4].replace(/\.$/, ''))) m = null;
  if (!m) m = low.match(/^with (mana value|power|toughness) (less|greater) than( or equal to)? (.+?)(?: (?:in|from) (?:your|a|an opponent'?s) graveyard)?(?: (?:and|from|to|can't|gains?|gets?)\b.*)?$/);
  if (!m) return null;
  const self = m[4].match(/^(?:this [a-z]+|[a-z][a-z ,'-]*?)'s (power|toughness)$/);
  let expr = self ? { kind: 'b110-source-stat', stat: self[1] } : parseAmountB101(m[4].replace(/\.$/, ''));
  if (!expr && /^x$/i.test(m[4].trim().replace(/\.$/, ''))) expr = 'X';   // Scrap Welder: "less than X" (X = the sacrificed artifact's mana value)
  // "the number of colors of mana spent to cast this creature": the trailing "to cast …" belongs to the amount
  if (!expr) { const full = low.match(/^with (?:mana value|power|toughness) (?:less|greater) than(?: or equal to)? (.+?)\.?$/); if (full) expr = parseAmountB101(full[1]); }
  return expr ? { stat: m[1], less: m[2] === 'less', orEqual: !!m[3], expr } : null;
}
const SWALLOW_AND = /\btarget [a-z ,'-]*? (?:and|then) (?:create|draw|put|return|exile|destroy|sacrifice|gain|lose|discard|tap|untap|mill|scry|search|investigate|you|remove|double|regenerate|goad|surveil|transform|shuffle)\b/i;   // build 110: also swallowed
const SWALLOWED = /\bwhere x is\b|(?<!less than or |greater than or )\bequal to\b|\bfor each\b|\b(?:becomes?|gains?|gets?|loses?) |\buntil end of turn\b|\bdeals \w+ damage\b|\bfor as long as\b/i;
function compileSingleClause(clause, opts = {}) {
  // "you may have this creature deal 3 damage to target creature" (Sand Strangler): the older damage wording took "You may have this creature" as the source and never asked.
  const mayHave = stripReminderText(normalizeClause(clause)).match(/^You may have (SELFNAME|this [a-z]+|it|that creature) (deal .+)$/i);
  if (mayHave) {
    const inner = compileSingleClause(`${mayHave[1]} ${mayHave[2].replace(/^deal\b/i, 'deals')}`, opts);
    if (inner.unsupported.length || !inner.effects.length) return { effects: [], requirements: [], unsupported: [stripReminderText(normalizeClause(clause))] };
    return { effects: [{ kind: 'condition', test: 'chosen', bind: 'mayDoHave', skip: inner.effects.length }, ...inner.effects], requirements: [{ kind: 'yes-no', bind: 'mayDoHave', label: `Have ${mayHave[1].replace(/^SELFNAME$/, opts.sourceName || 'it')} ${mayHave[2].replace(/\.$/, '')}?` }, ...inner.requirements], unsupported: [] };
  }
  const r = compileSingleClauseRaw(clause, opts);
  // "gains protection from the color of your choice": the older reading granted a keyword naming no colour (build 110 asks which colour).
  if (r.effects.some(e => e.kind === 'grant-keyword' && /protection from the colou?r of (?:your|its controller'?s) choice/i.test(e.keyword || ''))) {
    const text = stripReminderText(normalizeClause(clause)), effects = [], requirements = [];
    if (compileB110Only(text, { sourceName: opts.sourceName || 'Effect', effects, requirements }) && effects.length) return { effects, requirements, unsupported: [] };
    return { effects: [], requirements: [], unsupported: [text] };
  }
  // "target Symbiote" / "target Zombie": a creature type alone names no card type, so the scope found no candidates; it is a creature of that type.
  for (const q of r.requirements) {
    const sm = q.kind === 'target' ? /^target ([a-z]+)( you control| an opponent controls| you don't control)?$/.exec(q.scope || '') : null, w = sm?.[1];
    if (w && !/^(?:creature|permanent|artifact|enchantment|planeswalker|land|battle|equipment|opponent|player|spell|ability|aura|vehicle|food|clue|treasure|blood|map|gold|junk|shard|incubator|powerstone|saga|class|case|room|attraction|siege|fortification|curse|shrine|cartouche|trap|contraption|nonland|permanents|creatures|nontoken|token|forest|island|swamp|mountain|plains|desert|gate|cave|town|sphere|lair|locus|mine|tower)$/.test(w) && new RegExp(`\\btarget ${w}\\b`).test(String(clause).toLowerCase()) && new RegExp(`\\b[Tt]arget ${w[0].toUpperCase()}${w.slice(1)}\\b`).test(String(clause))) q.scope = `target ${w} creature${sm[2] || ''}`;
  }
  // batch 56 review: "target Djinn or Efreet" / "target Goblin or Orc you control" offered nothing (no card-type word in the scope): two
  // creature types are creatures of either type; a creature type or a non-creature subtype ("Mount or Vehicle", "Treefolk or Forest",
  // "Scarecrow or Plains") stays by hand.
  for (const q of r.requirements) {
    if (q.kind === 'multi-target' && /^target [A-Za-z'-]+s (?:and\/or|or) [A-Za-z'-]+s$/.test(q.scope || '') && !/\b(?:creatures|permanents|artifacts|enchantments|lands|planeswalkers)\b/i.test(q.scope)) return { effects: [], requirements: [], unsupported: [stripReminderText(normalizeClause(clause))] };   // Lagorin: "up to two target Mounts and/or Vehicles"
    const sm = q.kind === 'target' ? /^target ([a-z'-]+) or ([a-z'-]+)( you control| an opponent controls| you don't control)?$/.exec(q.scope || '') : null;
    if (!sm || !new RegExp(`\\b[Tt]arget ${sm[1][0].toUpperCase()}${sm[1].slice(1)} or ${sm[2][0].toUpperCase()}${sm[2].slice(1)}\\b`).test(String(clause))) continue;
    const LANDS = /^(?:forest|island|swamp|mountain|plains|desert|gate|cave)$/;
    if (LANDS.test(sm[1]) && LANDS.test(sm[2])) continue;
    if (CREATURE_TYPE_SET.has(sm[1]) && CREATURE_TYPE_SET.has(sm[2])) { q.scope = `target ${sm[1]} or ${sm[2]} creature${sm[3] || ''}`; continue; }
    return { effects: [], requirements: [], unsupported: [stripReminderText(normalizeClause(clause))] };
  }
  // "target card exiled with Nyla": the game does not remember which cards a permanent exiled, so no card could ever be chosen: left for the player.
  if (r.requirements.some(q => !/^linked-/.test(q.kind) && /\bexiled with\b/i.test(`${q.scope || ''} ${q.label || ''}`))) return { effects: [], requirements: [], unsupported: [stripReminderText(normalizeClause(clause))] };
  if (r.requirements.some(q => SWALLOWED.test(`${q.scope || ''} ${q.filter || ''}`) || SWALLOW_AND.test(`${q.scope || ''}`) || unenforceableLimit(q.scope))) {
    // The older reading took more than the target; a build-101 wording may read the whole sentence ("A gets +2/+0 … and up to one target … gets -0/-2 …").
    const text = stripReminderText(normalizeClause(clause)), effects = [], requirements = [];
    if (compileB101Only(text, { sourceName: opts.sourceName || 'Effect', effects, requirements }) && !requirements.some(q => SWALLOWED.test(`${q.scope || ''} ${q.filter || ''}`))) return { effects, requirements, unsupported: [] };
    { const e2 = [], r2 = []; if (compileB110Only(text, { sourceName: opts.sourceName || 'Effect', effects: e2, requirements: r2 }) && !r2.some(q => SWALLOWED.test(`${q.scope || ''} ${q.filter || ''}`) || SWALLOW_AND.test(`${q.scope || ''}`) || unenforceableLimit(q.scope))) return { effects: e2, requirements: r2, unsupported: [] }; }
    return { effects: [], requirements: [], unsupported: [text] };
  }
  return r;
}
function compileSingleClauseRaw(clause, { sourceName = 'Effect' } = {}) {
  const effects = [], requirements = [], unsupported = [];
  let c = stripReminderText(normalizeClause(clause));
  if (!c)
    return { effects, requirements, unsupported };
  if (/^(?:Activate only|Activate no more than|Activate no more times each turn than|This ability|Cast this spell|Play this ability|Do this only|Any player may activate this ability)\b/i.test(c))
    return { effects, requirements, unsupported };
  if (/^Choose (?:one|two|three|four|five|any number|one or more)\s*[—-]/i.test(c))
    return { effects, requirements, unsupported: [c] };
  let m;
  { const x37 = QUICK_B137B.test(c.replace(/\.$/, "")) ? compileB137B(c, (t, o) => compileEffectText(t, o), sourceName, requirements.length) : null; if (x37) { effects.push(...x37.effects); requirements.push(...x37.requirements); return { effects, requirements, unsupported }; } }   // b137B
  { const x36 = QUICK_B136B.test(c.replace(/\.$/, "")) ? compileB136B(c, (t, o) => compileEffectText(t, o), sourceName, requirements.length) : null; if (x36) { effects.push(...x36.effects); requirements.push(...x36.requirements); return { effects, requirements, unsupported }; } }   // b136B
  { const x35 = QUICK_B135B.test(c.replace(/\.$/, "")) ? compileB135B(c, (t, o) => compileEffectText(t, o), sourceName, requirements.length) : null; if (x35) { effects.push(...x35.effects); requirements.push(...x35.requirements); return { effects, requirements, unsupported }; } }   // b135B
  { const x37 = QUICK_B137C.test(c.replace(/\.$/, "")) ? compileB137C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x37) { effects.push(...x37.effects); requirements.push(...x37.requirements); return { effects, requirements, unsupported }; } }   // b137C
  { const x39 = QUICK_B139C.test(c.replace(/\.$/, "")) ? compileB139C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x39) { effects.push(...x39.effects); requirements.push(...x39.requirements); return { effects, requirements, unsupported }; } }   // b139C
  { const x38 = QUICK_B138C.test(c.replace(/\.$/, "")) ? compileB138C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x38) { effects.push(...x38.effects); requirements.push(...x38.requirements); return { effects, requirements, unsupported }; } }   // b137C
  { const x36 = QUICK_B136C.test(c.replace(/\.$/, "")) ? compileB136C(c, (t, o) => compileEffectText(t, o), sourceName, requirements.length) : null; if (x36) { effects.push(...x36.effects); requirements.push(...x36.requirements); return { effects, requirements, unsupported }; } }   // b136C
  { const x35 = QUICK_B135C.test(c.replace(/\.$/, "")) ? compileB135C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x35) { effects.push(...x35.effects); requirements.push(...x35.requirements); return { effects, requirements, unsupported }; } }   // b135C
  { const x34 = QUICK_B134C.test(c.replace(/\.$/, "")) ? compileB134C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x34) { effects.push(...x34.effects); requirements.push(...x34.requirements); return { effects, requirements, unsupported }; } }   // b134C
  { const x35 = QUICK_B135A.test(c.replace(/\.$/, "")) ? compileB135A(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x35) { effects.push(...x35.effects); requirements.push(...x35.requirements); return { effects, requirements, unsupported }; } }   // b135A
  { const x34 = QUICK_B134A.test(c.replace(/\.$/, "")) ? compileB134A(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x34) { effects.push(...x34.effects); requirements.push(...x34.requirements); return { effects, requirements, unsupported }; } }   // b134A
  { const x33 = QUICK_B133C.test(c.replace(/\.$/, "")) ? compileB133C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x33) { effects.push(...x33.effects); requirements.push(...x33.requirements); return { effects, requirements, unsupported }; } }   // b133C
  { const x32 = QUICK_B132C.test(c) ? compileB132C(c, (t, o) => compileEffectText(t, o), sourceName) : null; if (x32) { effects.push(...x32.effects); requirements.push(...x32.requirements); return { effects, requirements, unsupported }; } }   // b132C
  { const x31 = QUICK_B131C.test(c) ? compileB131C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x31) { effects.push(...x31.effects); requirements.push(...x31.requirements); return { effects, requirements, unsupported }; } }   // b131C
  { const x27 = QUICK_B127C.test(c) ? compileB127C(c, requirements.length, sourceName) : null; if (x27) { effects.push(...x27.effects); requirements.push(...x27.requirements); return { effects, requirements, unsupported }; } }   // b127C
  { const x26 = QUICK_B126C.test(c) ? compileB126C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x26) { effects.push(...x26.effects); requirements.push(...x26.requirements); return { effects, requirements, unsupported }; } }   // b126C
  // "Exiled with" wordings (effects-linked.js) read before the older wordings misread them.
  if (/\ball other permanents with the same name\b/i.test(c) && /\bexile\b/i.test(c)) return { effects: [], requirements: [], unsupported: [c] };   // Detention Sphere: the other permanents with that name are not exiled by the older reading
  if (/\bexiled\b/i.test(c) && compileLinkedOnly(c, { sourceName, effects, requirements })) return { effects, requirements, unsupported };
  // Phase 14 batch 2: a play permission for the cards just exiled (effects-b114.js).
  { const pm = !NO_PERMIT_B114 && /^(?:until|for as long|you may (?:play|cast))/i.test(c) ? compilePermitB114(c) : null; if (pm) { effects.push(pm); return { effects, requirements, unsupported }; } }
  { const eu = /exile cards from the top of|exiles cards from the top of/i.test(c) ? compileExileUntilB114(c, requirements.length) : null; if (eu) { effects.push(...eu.effects); requirements.push(...eu.requirements); return { effects, requirements, unsupported }; } }
  { const rb = /on the bottom of .* in a random order/i.test(c) ? compileRestBottomB114(c) : null; if (rb) { effects.push(rb); return { effects, requirements, unsupported }; } }
  // b114: "You draw two cards, lose 2 life, then mill two cards." (Funeral Rites, Pointed Discussion): a list of instructions
  { const dl = c.match(/^You draw (one|two|three|four|\d+) cards?, lose (one|two|three|four|\d+) life\.?$/i);   // (the "then …" part is split off first)
    if (dl) { const parts = [`Draw ${dl[1]} card${dl[1] === 'one' || dl[1] === '1' ? '' : 's'}.`, `You lose ${dl[2]} life.`].map(x => compileEffectText(x, { sourceName }));
      if (parts.every(x => x.supported && !x.requirements.length)) { for (const x of parts) effects.push(...x.effects); return { effects, requirements, unsupported }; } } }
  { const mA = B115A_RX.test(c) ? compileB115A(c, requirements.length, sourceName) : null; if (mA) { effects.push(...mA.effects); requirements.push(...mA.requirements); return { effects, requirements, unsupported }; } }   // b115A
  { const cC = /^(?:that (?:Mount or Vehicle|Mount|Vehicle) (?:gets|gains) |if it isn'?t a mana ability, )/i.test(c) ? compileB116C(c, sourceName, compileEffectText) : null; if (cC && !cC.requirements.length) { effects.push(...cC.effects); return { effects, requirements, unsupported }; } }   // b116C
  { const bB = QUICK_B115B.test(c) ? compileB115B(c, requirements.length, sourceName) : null; if (bB) { effects.push(...bB.effects); requirements.push(...bB.requirements); return { effects, requirements, unsupported }; } }   // b115B
  { const bB6 = QUICK_B116B.test(c) ? compileB116B(c, requirements.length, sourceName) : null; if (bB6) { effects.push(...bB6.effects); requirements.push(...bB6.requirements); return { effects, requirements, unsupported }; } }   // b116B
  if (QUICK_B120A.test(c)) { const mo = compileB120A(c, requirements.length, sourceName, compileEffectText); if (mo) { effects.push(...mo.effects); requirements.push(...mo.requirements); return { effects, requirements, unsupported }; } }   // b120A
  if (QUICK_B119B.test(c)) { const mo = compileMoreB119B(c, requirements.length, sourceName, compileEffectText); if (mo) { effects.push(...mo.effects); requirements.push(...mo.requirements); return { effects, requirements, unsupported }; } }   // b119B
  { const mA4 = QUICK_B124A.test(c) ? compileB124A(c, requirements.length, sourceName) : null; if (mA4) { effects.push(...mA4.effects); requirements.push(...mA4.requirements); return { effects, requirements, unsupported }; } }   // b124A
  { const mA3 = QUICK_B123A.test(c) ? compileB123A(c, requirements.length, sourceName) : null; if (mA3) { effects.push(...mA3.effects); requirements.push(...mA3.requirements); return { effects, requirements, unsupported }; } }   // b123A
  { const bB3 = QUICK_B123B.test(c) ? compileB123B(c, requirements.length, sourceName, compileEffectText) : null; if (bB3) { effects.push(...bB3.effects); requirements.push(...bB3.requirements); return { effects, requirements, unsupported }; } }   // b123B
  { const x23 = QUICK_B123C.test(c) ? compileB123C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x23) { effects.push(...x23.effects); requirements.push(...x23.requirements); return { effects, requirements, unsupported }; } }   // b123C
  { const x25 = QUICK_B125B.test(c) ? compileB125B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x25) { effects.push(...x25.effects); requirements.push(...x25.requirements); return { effects, requirements, unsupported }; } }   // b125B
  { const x24 = QUICK_B124B.test(c) ? compileB124B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x24) { effects.push(...x24.effects); requirements.push(...x24.requirements); return { effects, requirements, unsupported }; } }   // b124B
  { const x25 = QUICK_B125C.test(c) ? compileB125C(c) : null; if (x25) { effects.push(...x25.effects); requirements.push(...x25.requirements); return { effects, requirements, unsupported }; } }   // b125C
  { const mb = compileB122A(c, requirements.length, sourceName); if (mb) { effects.push(...mb.effects); requirements.push(...mb.requirements); return { effects, requirements, unsupported }; } }   // b122A
  { const xA6 = QUICK_B126A.test(c) ? compileB126A(c, requirements.length, sourceName, compileEffectText) : null; if (xA6) { effects.push(...xA6.effects); requirements.push(...xA6.requirements); return { effects, requirements, unsupported }; } }   // b126A: fallback readers
  { const xA7 = QUICK_B127A.test(c) ? compileB127A(c, requirements.length, sourceName, compileEffectText) : null; if (xA7) { effects.push(...xA7.effects); requirements.push(...xA7.requirements); return { effects, requirements, unsupported }; } }   // b127A
  { const xA9 = QUICK_B129A.test(c) ? compileB129A(c, requirements.length, sourceName, compileEffectText) : null; if (xA9) { effects.push(...xA9.effects); requirements.push(...xA9.requirements); return { effects, requirements, unsupported }; } }   // b129A
  { const x30 = QUICK_B130A.test(c) ? compileB130A(c, requirements.length, sourceName, compileEffectText) : null; if (x30) { effects.push(...x30.effects); requirements.push(...x30.requirements); return { effects, requirements, unsupported }; } }   // b130A
  { const xA8 = QUICK_B128A.test(c) ? compileB128A(c, requirements.length, sourceName, compileEffectText) : null; if (xA8) { effects.push(...xA8.effects); requirements.push(...xA8.requirements); return { effects, requirements, unsupported }; } }   // b128A
  { const x49 = QUICK_B149A.test(c.replace(/\.$/, '')) ? compileB149A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x49) { effects.push(...x49.effects); requirements.push(...x49.requirements); return { effects, requirements, unsupported }; } }   // b149A
  { const x48 = QUICK_B148A.test(c.replace(/\.$/, '')) ? compileB148A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x48) { effects.push(...x48.effects); requirements.push(...x48.requirements); return { effects, requirements, unsupported }; } }   // b148A
  { const x47 = QUICK_B147B.test(c.replace(/\.$/, '')) ? compileB147B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x47) { effects.push(...x47.effects); requirements.push(...x47.requirements); return { effects, requirements, unsupported }; } }   // b147B
  { const x46 = QUICK_B146B.test(c.replace(/\.$/, '')) ? compileB146B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x46) { effects.push(...x46.effects); requirements.push(...x46.requirements); return { effects, requirements, unsupported }; } }   // b146B
  { const x45 = QUICK_B145A.test(c.replace(/\.$/, '')) ? compileB145A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x45) { effects.push(...x45.effects); requirements.push(...x45.requirements); return { effects, requirements, unsupported }; } }   // b145A
  { const x46 = QUICK_B146A.test(c.replace(/\.$/, '')) ? compileB146A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x46) { effects.push(...x46.effects); requirements.push(...x46.requirements); return { effects, requirements, unsupported }; } }   // b146A
  { const x47 = QUICK_B147A.test(c.replace(/\.$/, '')) ? compileB147A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x47) { effects.push(...x47.effects); requirements.push(...x47.requirements); return { effects, requirements, unsupported }; } }   // b147A
  { const c180 = compileB180A(c); if (c180) { effects.push(...c180.effects); requirements.push(...c180.requirements); return { effects, requirements, unsupported }; } }   // b180A
  { const mb = compileMoreB180B(c, requirements.length); if (mb) { effects.push(...mb.effects); requirements.push(...mb.requirements); return { effects, requirements, unsupported }; } }   // b180B
  { const c195 = wholeB195C(c, compileEffectText, sourceName); if (c195) { effects.push(...c195.effects); requirements.push(...c195.requirements); return { effects, requirements, unsupported }; } }   // b195C
  { const c197 = wholeB197C(c, compileEffectText, sourceName); if (c197) { effects.push(...c197.effects); requirements.push(...c197.requirements); return { effects, requirements, unsupported }; } }   // b197C
  { const c196 = wholeB196C(c, compileEffectText, sourceName); if (c196) { effects.push(...c196.effects); requirements.push(...c196.requirements); return { effects, requirements, unsupported }; } }   // b196C
  { const mo = /(?:can['’]t attack\b.*\bunless\b|can['’]t attack or block unless|^create X treasure tokens, where X is the number of opponents)/i.test(c) ? compileB198C(c, compileEffectText, sourceName) : null; if (mo) { effects.push(...mo.effects); requirements.push(...mo.requirements); return { effects, requirements, unsupported }; } }   // b198C
  { const a13 = compileB213A(c, sourceName); if (a13) { effects.push(...a13.effects); requirements.push(...a13.requirements); return { effects, requirements, unsupported }; } }   // b213A
  { const mo = /^(?:(?:shuffle|exile) all (?:creature )?cards from your graveyard|it deals \w+ damage to (?:each creature defending player controls|the player or planeswalker it's attacking)|each creature blocking it gets|this creature deals \w+ damage to any target and \w+ damage to itself|attach this aura to target creature\.?$|goad each creature (?:that player|target opponent|defending player) controls|return (?:a|an|one|two|three) [a-z ]*cards? at random from your graveyard to |move a \+1\/\+1 counter from|return this card from your graveyard to the battlefield attached|(?:it|this creature) deals \w+ damage to each creature blocking it)/i.test(c) ? compileMoreB114(c, requirements.length, sourceName) : null; if (mo) { effects.push(...mo.effects); requirements.push(...mo.requirements); return { effects, requirements, unsupported }; } }
  { const mo = /^if you don't control a faerie, exile a card from your hand\.?$/i.test(c) ? compileMoreB215C(c) : null; if (mo) { effects.push(...mo.effects); requirements.push(...mo.requirements); return { effects, requirements, unsupported }; } }   // b215C
  { const c186 = compileB186C(c, sourceName); if (c186) { effects.push(...c186.effects); requirements.push(...c186.requirements); return { effects, requirements, unsupported }; } }   // b186C
  { const c185 = compileB185C(c); if (c185) { effects.push(...c185.effects); requirements.push(...c185.requirements); return { effects, requirements, unsupported }; } }   // b185C
  { const mb = compileClauseB153B(c, requirements.length, sourceName); if (mb) { effects.push(...mb.effects); requirements.push(...mb.requirements); return { effects, requirements, unsupported }; } }   // b153B
  { const n30 = QUICK_NUM_B130B.test(c) ? compileNumB130B(c, requirements.length) : null; if (n30) { effects.push(...n30.effects); requirements.push(...n30.requirements); return { effects, requirements, unsupported }; } }   // b130B: Expel the Interlopers
  { const x30 = QUICK_B130B.test(c) ? compileB130B(c) : null; if (x30) { effects.push(...x30.effects); requirements.push(...x30.requirements); return { effects, requirements, unsupported }; } }   // b130B
  { const x32 = QUICK_B132A.test(c) ? compileB132A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x32) { effects.push(...x32.effects); requirements.push(...x32.requirements); return { effects, requirements, unsupported }; } }   // b132A
  { const x33 = QUICK_B133A.test(c) ? compileB133A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x33) { effects.push(...x33.effects); requirements.push(...x33.requirements); return { effects, requirements, unsupported }; } }   // b133A
  { const x31 = QUICK_B131A.test(c) ? compileB131A(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x31) { effects.push(...x31.effects); requirements.push(...x31.requirements); return { effects, requirements, unsupported }; } }   // b131A
  { const x31 = QUICK_B131B.test(c) ? compileB131B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x31) { effects.push(...x31.effects); requirements.push(...x31.requirements); return { effects, requirements, unsupported }; } }   // b131B
  { const x66 = QUICK_B166C.test(c) ? compileB166C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x66) { effects.push(...x66.effects); requirements.push(...x66.requirements); return { effects, requirements, unsupported }; } }   // b166C
  { const x32 = QUICK_B132B.test(c) ? compileB132B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x32) { effects.push(...x32.effects); requirements.push(...x32.requirements); return { effects, requirements, unsupported }; } }   // b132B
  { const x33 = QUICK_B133B.test(c) ? compileB133B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x33) { effects.push(...x33.effects); requirements.push(...x33.requirements); return { effects, requirements, unsupported }; } }   // b133B
  { const x30 = QUICK_B130C.test(c) ? compileB130C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x30) { effects.push(...x30.effects); requirements.push(...x30.requirements); return { effects, requirements, unsupported }; } }   // b130C
  { const x29 = QUICK_B129C.test(c) ? compileB129C(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x29) { effects.push(...x29.effects); requirements.push(...x29.requirements); return { effects, requirements, unsupported }; } }   // b129C
  { const x26 = QUICK_B126B.test(c) ? compileB126B(c, requirements.length, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x26) { effects.push(...x26.effects); requirements.push(...x26.requirements); return { effects, requirements, unsupported }; } }   // b126B
  { const mb = /^(?:return (?:all|to their|each creature your opponents)|shuffle your graveyard and hand|attach (?:up to one target|this) equipment)/i.test(c) ? compileMoreB121B(c, requirements.length, sourceName) : null; if (mb) { effects.push(...mb.effects); requirements.push(...mb.requirements); return { effects, requirements, unsupported }; } }   // b121B
  { const x22 = QUICK_B122C.test(c) ? compileB122C(c, sourceName, compileEffectText) : null; if (x22) { effects.push(...x22.effects); requirements.push(...x22.requirements); return { effects, requirements, unsupported }; } }   // b122C
  { const x21 = QUICK_B121C.test(c) ? compileB121C(c, sourceName, compileEffectText) : null; if (x21) { effects.push(...x21.effects); requirements.push(...x21.requirements); return { effects, requirements, unsupported }; } }   // b121C
  { const x20 = QUICK_B120C.test(c) ? compileB120C(c, sourceName) : null; if (x20) { effects.push(...x20.effects); requirements.push(...x20.requirements); return { effects, requirements, unsupported }; } }   // b120C
  { const a9 = compileB119A(c, requirements.length, sourceName); if (a9) { effects.push(...a9.effects); requirements.push(...a9.requirements); return { effects, requirements, unsupported }; } }   // b119A
  // b116A: one-sentence wordings (effects-b116A.js)
  { const mA8 = QUICK_B118A.test(c) ? compileB118A(c, requirements.length, sourceName) : null; if (mA8) { effects.push(...mA8.effects); requirements.push(...mA8.requirements); return { effects, requirements, unsupported }; } }   // b118A
  { const mA7 = QUICK_B117A.test(c) ? compileB117A(c, requirements.length, sourceName) : null; if (mA7) { effects.push(...mA7.effects); requirements.push(...mA7.requirements); return { effects, requirements, unsupported }; } }   // b117A
  { const mA6 = QUICK_B116A.test(c) ? compileB116A(c, requirements.length, sourceName, effects) : null; if (mA6) { effects.push(...mA6.effects); requirements.push(...mA6.requirements); return { effects, requirements, unsupported }; } }
  { const mB8 = QUICK_B118B.test(c) ? compileB118B(c, requirements.length, sourceName) : null; if (mB8) { effects.push(...mB8.effects); requirements.push(...mB8.requirements); return { effects, requirements, unsupported }; } }   // b118B
  { const mA1 = QUICK_B121A.test(c) ? compileB121A(c, requirements.length, sourceName) : null; if (mA1) { effects.push(...mA1.effects); requirements.push(...mA1.requirements); return { effects, requirements, unsupported }; } }   // b121A
  { const mB22 = QUICK_B122B.test(c) ? compileB122B(c, requirements.length, sourceName) : null; if (mB22) { effects.push(...mB22.effects); requirements.push(...mB22.requirements); return { effects, requirements, unsupported }; } }   // b122B
  { const mB7 = QUICK_B117B.test(c) ? compileB117B(c, requirements.length, sourceName, effects) : null; if (mB7) { effects.push(...mB7.effects); requirements.push(...mB7.requirements); return { effects, requirements, unsupported }; } }   // b117B
  { const mi = /that many|^put (?:it|this card) (?:on the bottom|into its owner's library third)|^add (?:two|three) mana /i.test(c) ? compileMiscB114(c, requirements.length) : null; if (mi) { effects.push(...mi.effects); requirements.push(...mi.requirements); return { effects, requirements, unsupported }; } }
  // Draw.
  if ((m = c.match(/^(You|Target player|Target opponent|Each player|Each opponent) draws? (a|an|one|two|three|four|five|six|seven|eight|nine|ten|X|cards? equal to the number of .+|cards? equal to the greatest power among .+|cards? equal to the greatest toughness among .+|that many cards?)(?: cards?)?\.?$/i))) {
    const scope = scopeFromSubject(m[1]);
    let phrase = m[2].replace(/^cards? equal to /i, '');
    let amount = phrase === 'that many cards' ? { kind: 'binding', bind: 'thatMany' } : amountExpr(phrase);
    if (amount == null)
      amount = numberFromText(phrase);
    const e = { kind: 'draw', scope: scope.startsWith('target-') ? 'you' : scope, amount };
    if (scope.startsWith('target-'))
      e.bind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Draw (a|an|one|two|three|four|five|six|seven|eight|nine|ten|X) cards?\.?$/i))) {
    effects.push({ kind: 'draw', scope: 'you', amount: numberFromText(m[1]) ?? m[1].toUpperCase() });
    return { effects, requirements, unsupported };
  }
  if (/^Draw that many cards?\.?$/i.test(c)) {
    effects.push({ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'thatMany' } });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Draw cards? equal to (the number of .+|the greatest power among .+|the greatest toughness among .+)\.?$/i))) {
    effects.push({ kind: 'draw', scope: 'you', amount: amountExpr(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Draw a card for each (.+)\.?$/i)) && countExprFromPhrase(m[1])) {
    effects.push({ kind: 'draw', scope: 'you', amount: countExprFromPhrase(m[1]) });
    return { effects, requirements, unsupported };
  }
  // Discard.
  if (/^Discard your hand\.?$/i.test(c)) {
    effects.push({ kind: 'discard-hand', scope: 'you', countBind: 'thatMany' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(You|Target player|Target opponent|Each player|Each opponent) discards? (a|an|one|two|three|four|five|six|seven|X) cards?\.?$/i))) {
    const scope = scopeFromSubject(m[1]), amount = numberFromText(m[2]) ?? m[2].toUpperCase();
    const e = { kind: 'discard', scope: scope.startsWith('target-') ? 'you' : scope, amount };
    if (scope.startsWith('target-'))
      e.bind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    e.cardsBind = `discardCards${requirements.length}`;
    requirements.push({ kind: 'discard-cards', bind: e.cardsBind, playerBind: e.bind || null, scope: scope === 'each-opponent' ? 'each-opponent' : scope === 'each-player' ? 'each-player' : scope === 'you' ? 'you' : 'target', amount });
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Discard (a|an|one|two|three|four|five) cards?\.?$/i))) {
    const amount = numberFromText(m[1]);
    const bind = `discardCards${requirements.length}`;
    requirements.push({ kind: 'discard-cards', bind, scope: 'you', amount });
    effects.push({ kind: 'discard', scope: 'you', amount, cardsBind: bind });
    return { effects, requirements, unsupported };
  }
  // Mill.
  if ((m = c.match(/^(You|Target player|Target opponent|Each player|Each opponent) mills? (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) cards?\.?$/i))) {
    const scope = scopeFromSubject(m[1]), e = { kind: 'mill', scope: scope.startsWith('target-') ? 'you' : scope, amount: numberFromText(m[2]) ?? m[2].toUpperCase() };
    if (scope.startsWith('target-'))
      e.bind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Mill (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) cards?\.?$/i))) {
    effects.push({ kind: 'mill', scope: 'you', amount: numberFromText(m[1]) ?? m[1].toUpperCase() });
    return { effects, requirements, unsupported };
  }
  // Life.
  if ((m = c.match(/^(You|Target player|Target opponent|Each player|Each opponent) (gains?|loses?) (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) life\.?$/i))) {
    const scope = scopeFromSubject(m[1]), e = { kind: 'life', scope: scope.startsWith('target-') ? 'you' : scope, amount: numberFromText(m[3]) ?? m[3].toUpperCase(), deltaSign: /gain/i.test(m[2]) ? 1 : -1 };
    if (scope.startsWith('target-'))
      e.bind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Each opponent|Each player) loses life equal to (the number of .+|the greatest power among .+|the greatest toughness among .+)\.?$/i))) {
    effects.push({ kind: 'life', scope: scopeFromSubject(m[1]), amount: amountExpr(m[2]), deltaSign: -1 });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^You gain life equal to (the number of .+|the greatest power among .+|the greatest toughness among .+)\.?$/i))) {
    effects.push({ kind: 'life', scope: 'you', amount: amountExpr(m[1]), deltaSign: 1 });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Your life total becomes (\d+|one|two|three|four|five|ten|twenty|forty)\.?$/i))) {
    effects.push({ kind: 'set-life', scope: 'you', amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Each opponent loses (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) life and you gain (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) life\.?$/i))) {
    effects.push({ kind: 'life', scope: 'each-opponent', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), deltaSign: -1 }, { kind: 'life', scope: 'you', amount: numberFromText(m[2]) ?? m[2].toUpperCase(), deltaSign: 1 });
    return { effects, requirements, unsupported };
  }
  // Damage, fight.
  if ((m = c.match(/^(?:This spell|(?!If\b(?![^,]*? this way,))[^.]+?) deals? (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) damage to (any target|target creature|target creature or planeswalker|target player or planeswalker|target opponent or planeswalker|target player|target opponent|target permanent)\.?$/i))) {
    const bind = targetRequirement(requirements, m[2].toLowerCase(), m[2]);
    effects.push({ kind: 'damage', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), bind, sourceName });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(?:then )?it deals damage equal to its power to (any target|target creature(?: an opponent controls| you don'?t control)?|target player|target opponent|target permanent|target creature or planeswalker(?: an opponent controls| you don'?t control)?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    // Build 102: "it" is the creature the ability is about (settled later: the earlier target, else the trigger's creature),
    // and that creature deals the damage.
    effects.push({ kind: 'damage-from-selected-creature', sourceBind: 'b101It', targetBind: bind, bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Target creature you control deals damage equal to its power to (any other target|any target|target creature|target player|target opponent)\.?$/i))) {
    const sourceBind = targetRequirement(requirements, 'target creature you control', 'Creature you control');
    const targetBind = targetRequirement(requirements, m[1].toLowerCase(), m[1], { excludeBind: sourceBind });
    effects.push({ kind: 'damage-from-selected-creature', sourceBind, targetBind, amount: { kind: 'source-power' } });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature you control) fights (target creature you don'?t control|another target creature)\.?$/i))) {
    const sourceBind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    const targetBind = targetRequirement(requirements, m[2].toLowerCase(), m[2], { excludeBind: sourceBind });
    effects.push({ kind: 'fight', sourceBind, targetBind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature) fights (target creature|target creature you don'?t control|another target creature)\.?$/i))) {
    const sourceBind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    const targetBind = targetRequirement(requirements, m[2].toLowerCase(), m[2], { excludeBind: sourceBind });
    effects.push({ kind: 'fight', sourceBind, targetBind });
    return { effects, requirements, unsupported };
  }
  // "Target creature you control gets +2/+2 … It fights target creature you don't control." (the first creature targeted)
  if ((m = c.match(/^(?:It|That creature) fights (target creature(?: you don'?t control)?|another target creature|target creature an opponent controls)\.?$/i))) {
    const targetBind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'fight', sourceBind: 'firstTarget', targetBind, bind: targetBind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Return all (creature|artifact|enchantment|land|permanent) cards? from your graveyard to your hand\.?$/i))) {
    effects.push({ kind: 'graveyard-zone-each', scope: 'you', filter: m[1].toLowerCase(), to: 'hand' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Exile all cards from (target player)'?s graveyard\.?$/i))) {
    const playerBind = playerRequirement(requirements, 'player', m[1]);
    effects.push({ kind: 'graveyard-zone-each', scope: 'target-player', filter: 'card', to: 'exile', playerBind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Tap|Untap) all (creatures|artifacts|lands|permanents) (target player) controls\.?$/i))) {
    const playerBind = playerRequirement(requirements, 'player', m[3]);
    effects.push({ kind: m[1].toLowerCase() === 'tap' ? 'tap-each' : 'untap-each', scope: 'target-player', filter: m[2].replace(/s$/, ''), playerBind });
    return { effects, requirements, unsupported };
  }
  // Mass removal / bounce and temporary combat restrictions.
  if ((m = c.match(/^Destroy all (creatures|artifacts|enchantments|lands|permanents)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: m[1].replace(/s$/, ''), to: 'graveyard', destroy: true });
    return { effects, requirements, unsupported };
  }
  // All Is Dust, Kindred Dominance, Raise the Palisade, Culling Ritual.
  if ((m = c.match(/^Each player sacrifices all permanents they control that are one or more colors\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: 'permanent', to: 'graveyard', colored: true, sacrifice: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Destroy|Exile) all creatures that aren'?t of the chosen type\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: 'creature', to: /destroy/i.test(m[1]) ? 'graveyard' : 'exile', destroy: /destroy/i.test(m[1]), notChosenType: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Return all creatures that aren'?t of the chosen type to their owners?'? hands?\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: 'creature', to: 'hand', notChosenType: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Destroy each nonland permanent with mana value (\d+) or less\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: 'nonland permanent', to: 'graveyard', destroy: true, maxManaValue: Number(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Exile all (creatures|artifacts|enchantments|lands|permanents)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: m[1].replace(/s$/, ''), to: 'exile' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Return all (creatures|artifacts|enchantments|lands|permanents) to their owners?' hands?\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: m[1].replace(/s$/, ''), to: 'hand' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature[^.]*) can'?t block this turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'combat-restriction', bind, restriction: 'cant-block', expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target (?:[a-z]+ )?creature[^.]*) can'?t be blocked this turn\.?$/i))) {
    // Rogue's Passage, Access Tunnel ("with power 3 or less")
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'combat-restriction', bind, restriction: 'cant-be-blocked', expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature[^.]*) can'?t attack or block this turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'combat-restriction', bind, restriction: 'cant-attack-or-block', expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature[^.]*) (?:must attack this combat|attacks this (?:turn|combat)) if able\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'combat-restriction', bind, restriction: 'must-attack', expires: /turn/i.test(c) ? 'cleanup' : 'end-combat' });
    return { effects, requirements, unsupported };
  }
  if (/^Target creature blocks target creature this turn if able\.?$/i.test(c)) {
    const blockerBind = targetRequirement(requirements, 'target creature', 'Creature that must block');
    const attackerBind = targetRequirement(requirements, 'target creature', 'Creature to block', { excludeBind: blockerBind });
    effects.push({ kind: 'force-block', blockerBind, attackerBind, expires: 'end-combat' });
    return { effects, requirements, unsupported };
  }
  // Destroy/exile/bounce / graveyard moves.
  if ((m = c.match(/^For each opponent, destroy up to one target (artifact or enchantment|artifact|enchantment) that player controls\.?$/i))) {
    const bind = `perOpponent${requirements.length}`;
    requirements.push({ kind: 'per-opponent-up-to-one', bind, filter: m[1].toLowerCase(), label: `Up to one ${m[1]} for each opponent` });
    effects.push({ kind: 'destroy-selected-many', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Destroy (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'destroy', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Exile (target .+?)\.?$/i)) && !/ until .+ leaves the battlefield/i.test(c)) {
    const scope = m[1].toLowerCase();
    if (/card .*graveyard/.test(scope)) {
      const bind = `grave${requirements.length}`;
      requirements.push({ kind: 'graveyard-target', bind, scope, label: m[1] });
      effects.push({ kind: 'move-zone', bind, to: 'exile' });
      return { effects, requirements, unsupported };
    }
    const bind = targetRequirement(requirements, scope, m[1]);
    effects.push({ kind: 'exile', bind });
    return { effects, requirements, unsupported };
  }
  if (!/^Return target [^,.]*?\bcards? (?:from|in) (?:a|target player'?s) graveyard to its owner'?s hand\.?$/i.test(c) && (m = c.match(/^Return (target .+?) to (?:its|their) owner'?s hand\.?$/i))) {   // a card from a graveyard is a graveyard choice (below), not a permanent
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'bounce', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Return ((?:another )?target (?:.+? )?card(?: with (?:mana value|power|toughness) (?:less|greater) than(?: or equal to)? .+?)?) (?:from|in) (your|a|target player'?s) graveyard to (?:your|its owner'?s) hand\.?$/i))) {
    const bind = `grave${requirements.length}`;
    requirements.push({ kind: 'graveyard-target', bind, scope: `${m[1].toLowerCase()}${/^your$/i.test(m[2]) ? ' in your graveyard' : ''}`, label: `${m[1]} in ${/^your$/i.test(m[2]) ? 'your' : 'a'} graveyard` });
    effects.push({ kind: 'return-from-graveyard', bind, to: 'hand' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(?:Return|Put) (target (?:.+? )?card) from (your|a|target player'?s) graveyard (?:to|onto) the battlefield( tapped)?( and attacking)?(?: under your control)?\.?$/i)) && !(m[4] && !/creature/i.test(m[1]))) {
    const bind = `grave${requirements.length}`;
    requirements.push({ kind: 'graveyard-target', bind, scope: `${m[1].toLowerCase()}${/^your$/i.test(m[2]) ? ' in your graveyard' : ''}`, label: `${m[1]} in ${/^your$/i.test(m[2]) ? 'your' : 'a'} graveyard` });
    effects.push({ kind: 'return-from-graveyard', bind, to: 'battlefield', tapped: !!m[3], ...(m[4] ? { attacking: true } : {}) });   // b114: "tapped and attacking" (Olivia, Crimson Bride)
    return { effects, requirements, unsupported };
  }
  // Follow-up sentences that refer to the card the previous sentence moved.
  if ((m = c.match(/^Its controller (gains|loses) life equal to its (power|toughness|mana value)\.?$/i))) {
    effects.push({ kind: 'life', scope: 'target', bind: '__lastController', amount: { kind: 'binding', bind: /power/i.test(m[2]) ? '__lastPower' : /toughness/i.test(m[2]) ? '__lastToughness' : '__lastManaValue' }, deltaSign: /gains/i.test(m[1]) ? 1 : -1 });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^You (gain|lose) life equal to (?:its|that (?:card|creature|permanent)'?s) (power|toughness|mana value)\.?$/i))) {
    effects.push({ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: /power/i.test(m[2]) ? '__lastPower' : /toughness/i.test(m[2]) ? '__lastToughness' : '__lastManaValue' }, deltaSign: /gain/i.test(m[1]) ? 1 : -1 });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Put (target .+? card) from (?:your|a) graveyard on top of (?:your|its owner'?s) library\.?$/i))) {
    const bind = `grave${requirements.length}`;
    requirements.push({ kind: 'graveyard-target', bind, scope: m[1].toLowerCase(), label: m[1] });
    effects.push({ kind: 'move-zone', bind, to: 'library', position: 'top' });
    return { effects, requirements, unsupported };
  }
  // Sacrifice as an effect (not a cost).
  if ((m = c.match(/^(You|Each player|Each opponent|Target player|Target opponent) sacrifices? (a|an|one|two|three|four|five|\d+) (creature|artifact|enchantment|land|permanent)s?\.?$/i))) {
    const scope = scopeFromSubject(m[1]), amount = numberFromText(m[2]);
    const e = { kind: 'sacrifice-many', scope: scope.startsWith('target-') ? 'you' : scope, amount, filter: m[3].toLowerCase() };
    if (scope.startsWith('target-'))
      e.playerBind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    e.bind = cardSelectionRequirement(requirements, { scope: scope === 'each-opponent' ? 'each-opponent' : scope === 'each-player' ? 'each-player' : scope === 'you' ? 'you' : 'target', filter: e.filter, amount, label: `Choose ${m[3]} to sacrifice`, playerBind: e.playerBind || null });
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Sacrifice (a|an|one|two|three|four|five|\d+) (creature|artifact|enchantment|land|permanent)s?\.?$/i))) {
    const amount = numberFromText(m[1]);
    const bind = cardSelectionRequirement(requirements, { scope: 'you', filter: m[2].toLowerCase(), amount, label: `Choose ${m[2]} to sacrifice` });
    effects.push({ kind: 'sacrifice-many', scope: 'you', amount, filter: m[2].toLowerCase(), bind });
    return { effects, requirements, unsupported };
  }
  // Counters.
  const selfName = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Every way a card's text names itself: full name, the short name before a comma ("Mondrak"), "this artifact" …
  const shortName = String(sourceName || '').split(',')[0].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const selfAny = `(?:${selfName}|${shortName}|this (?:creature|permanent|artifact|enchantment|land|Equipment|Aura|Saga|Vehicle|Spacecraft|planeswalker))`;
  const selfCounterRe = rx(`^Put (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+) ([+-]\\d+\\/[+-]\\d+|\\+1\\/\\+1|-1\\/-1|[A-Za-z][A-Za-z -]+) counters? on (?:${selfAny}|it)\\.?$`, 'i');
  if ((m = c.match(selfCounterRe))) {
    // "on it" in a trigger is the event's creature (the one that entered); for its own abilities that is the source.
    effects.push({ kind: 'counter', bind: / on it\.?$/i.test(c) ? 'eventCard' : 'sourceId', counter: m[2].trim(), amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Put (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? on (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[3].toLowerCase(), m[3]);
    effects.push({ kind: 'counter', bind, counter: m[2].trim(), amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  // "another target creature", "up to one target creature": the player picks (or, for "up to one", may pick none).
  if ((m = c.match(/^Put (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? on (another target|up to one (?:other )?target) (.+?)\.?$/i))) {
    const upTo = /^up to one/i.test(m[3]), other = /another|other/i.test(m[3]);
    const bind = targetRequirement(requirements, `target ${m[4].toLowerCase()}`, `${m[3].toLowerCase()} ${m[4]}`, { optional: upTo, notSource: other });
    effects.push({ kind: 'counter', bind, counter: m[2].trim(), amount: numberFromText(m[1]), optional: upTo });
    return { effects, requirements, unsupported };
  }
  // "Return a land you control to its owner's hand." (bounce lands): chosen as it resolves.
  if ((m = c.match(/^Return (a|an) (land|creature|artifact|enchantment|permanent|nonland permanent)( you control)? to its owner'?s hand\.?$/i))) {
    const bind = `choice${requirements.length}`;
    requirements.push({ kind: 'choose-permanent', bind, scope: `${m[2].toLowerCase()}${m[3] ? ' you control' : ''}`, label: `${m[1]} ${m[2]}${m[3] || ''} to return to its owner's hand` });
    effects.push({ kind: 'bounce', bind });
    return { effects, requirements, unsupported };
  }
  // "on a creature you control" (no "target"): chosen as it resolves; hexproof does not stop it.
  if ((m = c.match(/^Put (a|an|one|two|three|four|five|\d+) ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? on (a|an|another) (creature|artifact creature|artifact|permanent|planeswalker|land)( you control)?\.?$/i))) {
    const bind = `choice${requirements.length}`;
    requirements.push({ kind: 'choose-permanent', optional: true, bind, scope: `${m[4].toLowerCase()}${m[5] ? ' you control' : ''}`, label: `${m[3].toLowerCase()} ${m[4]}${m[5] || ''} to get the counter${numberFromText(m[1]) === 1 ? '' : 's'}`, notSource: /another/i.test(m[3]) });
    effects.push({ kind: 'counter', bind, counter: m[2].trim(), amount: numberFromText(m[1]), optional: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Put (a|an|one|two|three|four|five|\d+) ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? on each (creature|artifact|enchantment|land|permanent) you control\.?$/i))) {
    effects.push({ kind: 'counter-each', scope: 'you', filter: m[3].toLowerCase(), counter: m[2].trim(), amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Remove (a|an|one|two|three|four|five|\d+) ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? from (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[3].toLowerCase(), m[3]);
    effects.push({ kind: 'remove-counter', bind, counter: m[2].trim(), amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  if (/^Proliferate\.?$/i.test(c)) {
    const bind = `proliferate${requirements.length}`;
    requirements.push({ kind: 'proliferate', bind, label: 'Choose permanents and/or players with counters' });
    effects.push({ kind: 'proliferate', bind });
    return { effects, requirements, unsupported };
  }
  // Tap / untap.
  if ((m = c.match(/^(Tap|Untap) up to (one|two|three|four|five|\d+) target (creatures|artifacts|lands|permanents)\.?$/i))) {
    const max = numberFromText(m[2]);
    const bind = `multi${requirements.length}`;
    requirements.push({ kind: 'multi-target', bind, scope: `target ${m[3]}`, min: 0, max, label: `Choose up to ${max} ${m[3]}` });
    effects.push({ kind: m[1].toLowerCase() === 'tap' ? 'tap-many' : 'untap-many', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Tap|Untap) (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[2].toLowerCase(), m[2]);
    effects.push({ kind: m[1].toLowerCase(), bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Tap|Untap) all (creatures|artifacts|lands|permanents) you control\.?$/i))) {
    effects.push({ kind: m[1].toLowerCase() === 'tap' ? 'tap-each' : 'untap-each', scope: 'you', filter: m[2].replace(/s$/, '') });
    return { effects, requirements, unsupported };
  }
  // P/T and temporary keywords.
  if ((m = c.match(/^(Target creature[^.]*) gets ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'pump', bind, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  // "Target creature gets +X/+0 until end of turn." (X from the cost)
  if ((m = c.match(/^(Target creature[^.]*) gets ([+-](?:\d+|X))\/([+-](?:\d+|X)) until end of turn\.?$/i)) && /X/.test(m[2] + m[3])) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'pump', bind, power: /X/.test(m[2]) ? m[2].replace('+', '') : Number(m[2]), toughness: /X/.test(m[3]) ? m[3].replace('+', '') : Number(m[3]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  // Justice Strike: "Target creature deals damage to itself equal to its power."
  if (/^Target creature deals damage to itself equal to its power\.?$/i.test(c)) {
    const bind = targetRequirement(requirements, 'target creature', 'target creature');
    effects.push({ kind: 'damage', bind, amount: { kind: 'bound-power', bind }, sourceName: 'That creature', fromTarget: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Destroy all (artifacts|creatures|enchantments|lands|planeswalkers) and (artifacts|creatures|enchantments|lands|planeswalkers)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: `${m[1].replace(/s$/, '').toLowerCase()} or ${m[2].replace(/s$/, '').toLowerCase()}`, to: 'graveyard', destroy: true });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Creatures you control|Each creature you control) get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'you', filter: 'creature', power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  // "Target creature gets +1/+1 and gains flying until end of turn." (the subject must not swallow "gets +1/+1 and")
  if ((m = c.match(/^(Target (?:[a-z]+ )?(?:creature|permanent)(?:(?! gets? )[^.])*?) gets? ([+-](?:\d+|X))\/([+-](?:\d+|X)) and gains? ([A-Za-z][A-Za-z ,-]+?) until end of turn\.?$/i)) && KEYWORD_LIST(m[4]).length) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'pump', bind, power: /X/.test(m[2]) ? m[2].replace('+', '') : Number(m[2]), toughness: /X/.test(m[3]) ? m[3].replace('+', '') : Number(m[3]), expires: 'cleanup' });
    for (const keyword of KEYWORD_LIST(m[4])) effects.push({ kind: 'grant-keyword', bind, keyword, enabled: true, expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target (?:[a-z]+ )?(?:creature|permanent)(?:(?! gets? [+-])[^.])*?) gains? ([A-Za-z][A-Za-z ,-]+?) until end of turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    for (const keyword of m[2].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean))
      effects.push({ kind: 'grant-keyword', bind, keyword, enabled: true, expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Creatures|Permanents|Artifacts|Each creature|Each permanent) you control gains? ([A-Za-z][A-Za-z ,-]+?) until end of turn\.?$/i))) {
    // "gain hexproof and indestructible", "gain flying, vigilance, and double strike": one effect per keyword.
    const filter = /permanent/i.test(m[1]) ? 'permanent' : /artifact/i.test(m[1]) ? 'artifact' : 'creature';
    for (const keyword of m[2].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean))
      effects.push({ kind: 'grant-keyword-each', scope: 'you', filter, keyword, expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if (/^This spell can'?t be countered\.?$/i.test(c)) return { effects, requirements, unsupported };
  if ((m = c.match(/^(?:You may )?Draw up to (one|two|three|four|\d+) cards\.?$/i))) {
    const bind = `number${requirements.length}`, max = numberFromText(m[1]);
    requirements.push({ kind: 'number', bind, min: 0, max, label: `Draw how many cards (0–${max})?` });
    effects.push({ kind: 'draw', scope: 'you', amount: { kind: 'binding', bind } });
    return { effects, requirements, unsupported };
  }
  if (/^Add an amount of \{C\} equal to that spell'?s mana value\.?$/i.test(c)) {
    effects.push({ kind: 'add-mana', color: 'C', amount: { kind: 'binding', bind: 'counteredManaValue' } });
    return { effects, requirements, unsupported };
  }
  // "It deals 1 damage to you." (City of Brass, Mana Vault)
  if ((m = c.match(rx(`^(?:This (?:artifact|creature|land|enchantment|permanent)|It|~|${String(sourceName || '~').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}) deals (one|two|three|\\d+) damage to you\\.?$`, 'i')))) {
    effects.push({ kind: 'damage', amount: numberFromText(m[1]), toController: true, sourceName });
    return { effects, requirements, unsupported };
  }   // checked when something tries to counter it
  // Valley Floodcaller: "Birds, Frogs, Otters, and Rats you control get +1/+1 until end of turn."
  if ((m = c.match(/^((?:[A-Z][a-z]+, )+(?:and )?[A-Z][a-z]+|[A-Z][a-z]+ and [A-Z][a-z]+) you control get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/))) {
    const subs = m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map(w => w.trim().replace(/ves$/, 'f').replace(/s$/, '')).filter(Boolean);
    effects.push({ kind: 'pump-each', scope: 'you', filter: `creature|anysub:${subs.join(',')}`, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Non-([A-Z][a-z]+) creatures you control get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'you', filter: `creature|non:${m[1].toLowerCase()}`, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Return all attacking creatures to their owners?'?s? hands?\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: 'creature|attacking', to: 'hand' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Untap up to (one|two|three|four|five|six|seven|eight|nine|ten|\d+) lands\.?$/i))) {
    const bind = cardSelectionRequirement(requirements, { scope: 'you', filter: 'land', amount: numberFromText(m[1]), label: 'lands to untap' });
    requirements[requirements.length - 1].upTo = true;
    effects.push({ kind: 'untap-selection', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Each opponent|Target opponent|Target player) loses X life, where X is your devotion to (white|blue|black|red|green)\.?$/i))) {
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[2].toLowerCase()];
    const e = { kind: 'life', scope: /each/i.test(m[1]) ? 'each-opponent' : 'you', amount: { kind: 'devotion', color }, deltaSign: -1 };
    if (!/each/i.test(m[1])) { e.bind = `player${requirements.length}`; requirements.push({ kind: 'player', bind: e.bind, scope: /opponent/i.test(m[1]) ? 'opponent' : 'player', label: m[1].toLowerCase() }); }
    effects.push(e);
    return { effects, requirements, unsupported };
  }
  if (/^You gain life equal to the life lost this way\.?$/i.test(c)) {
    effects.push({ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: 'lifeLostThisWay' }, deltaSign: 1 });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Put (a|an|one|two|\d+) (\+1\/\+1|[A-Za-z]+) counters? on each ([A-Z][a-z]+) creature you control\.?$/i))) {
    if (/^other$/i.test(m[3])) effects.push({ kind: 'counter-each', scope: 'you', filter: 'creature', other: true, counter: m[2], amount: numberFromText(m[1]) });
    else effects.push({ kind: 'counter-each', scope: 'you', filter: `creature|type:${m[3].toLowerCase()}`, counter: m[2], amount: numberFromText(m[1]) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^All creatures get ([+-](?:\d+|X))\/([+-](?:\d+|X)) until end of turn\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'all', filter: 'creature', power: m[1], toughness: m[2], expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Destroy all creatures with mana value (\d+) or (less|greater)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: `creature|mv${m[2].toLowerCase() === 'less' ? '<=' : '>='}${m[1]}`, to: 'graveyard', destroy: true });
    return { effects, requirements, unsupported };
  }
  if (/^(?:It|They|That creature|A creature destroyed this way|Creatures destroyed this way) can'?t be regenerated\.?$/i.test(c)) {
    return { effects, requirements, unsupported };   // the game has no regeneration shields to stop
  }
  // Tokens.
  if ((m = c.match(/^For each opponent, create a (\d+)\/(\d+) ([^.]*?) creature token\.?$/i))) {
    const typeWords = m[3].trim(), subtype = (typeWords.match(/(?:white|blue|black|red|green|colorless)?\s*([A-Z][A-Za-z'-]+)(?:\s+creature)?$/i) || [])[1] || 'Creature';
    effects.push({ kind: 'create-token', amount: { kind: 'opponents' }, power: Number(m[1]), toughness: Number(m[2]), name: subtype, typeLine: `Token Creature — ${subtype}`, colors: tokenColors(typeWords) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Create a (\d+)\/(\d+) ([^.]*?) creature token for each (.+)\.?$/i)) && countExprFromPhrase(m[4])) {
    const typeWords = m[3].trim(), { subtype, typeLine: tokenLine, landText } = tokenKind(typeWords);
    effects.push({ kind: 'create-token', amount: countExprFromPhrase(m[4]), power: Number(m[1]), toughness: Number(m[2]), name: subtype, typeLine: tokenLine, colors: tokenColors(typeWords), ...(landText ? { oracleText: landText } : {}) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Create (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) (\d+)\/(\d+) ([^.]*?) creature tokens?(?: with ((?:[^."]|"[^"]*"?)+))?\.?$/i))) {
    const typeWords = m[4].trim();
    const { subtype, typeLine: tokenLine, landText } = tokenKind(typeWords);
    // `with flying and "This token can't block."`: the words before the quote are keywords, the quote is the token's own rules text.
    const withText = m[5] || '', q = withText.indexOf('"');
    const kws = (q >= 0 ? withText.slice(0, q).replace(/\s*(?:,\s*)?(?:and\s*)?$/i, '') : withText).split(/,| and /).map(x => x.trim()).filter(Boolean);
    const quotes = q >= 0 ? [...withText.slice(q).matchAll(/"([^"]*)"?/g)].map(x => x[1].replace(/[,\s]+$/, '').trim()).filter(x => x && !/^(?:and|,)$/i.test(x)) : [];
    const rules = [landText, ...quotes.map(x => x.replace(/([^.])$/, '$1.'))].filter(Boolean).join('\n');
    // build 112: "with vigilance that's attacking" / "with lifelink that are tapped and attacking" (Brimaz, Leonin Warleader, Geist of Saint Traft) used to be read as
    // keywords; the tokens now enter (tapped and) attacking. "… that's blocking that creature" stays by hand.
    let attacking = false, tappedTok = false, named = null;
    const kw2 = [];
    for (let k of kws) {
      const nm = k.match(/^(.*?)\s*\bnamed ([A-Z][A-Za-z' -]+?)(\s+(?:that'?s|that are)\b.*)?$/);   // "with flying named Ballistic Boulder that's tapped and attacking"
      if (nm) { named = nm[2].trim(); k = `${nm[1]}${nm[3] || ''}`.trim(); if (!k) continue; }
      const am = k.match(/^(.*?)\s*\b(?:that'?s|that are)\s+(tapped and )?attacking(?: that player)?$/i);
      if (am) { attacking = true; tappedTok = !!am[2]; if (am[1]) kw2.push(am[1].trim()); }
      else if (/^attacking(?: that player)?$/i.test(k) && kw2.length && /that are tapped$|that'?s tapped$/i.test(kw2[kw2.length - 1])) { attacking = true; tappedTok = true; kw2[kw2.length - 1] = kw2[kw2.length - 1].replace(/\s*(?:that are|that'?s) tapped$/i, ''); }
      else kw2.push(k);
    }
    if (kw2.some(k => /\b(?:that'?s|that are|attacking|blocking|tapped)\b/i.test(k))) { unsupported.push(c); return { effects, requirements, unsupported }; }
    // batch 69 review: "with menace and you gain 1 life" / "with haste and sacrifice it …": a following instruction is not a keyword (it was dropped)
    if (kw2.some(k => /^(?:you|gain|gains|draw|draws|sacrifice|put|target|each|it|they|exile|return|destroy|tap|untap|create|deal|deals|lose|loses|mill|scry|surveil|that|then|search|discard|counter)\b/i.test(k))) { unsupported.push(c); return { effects, requirements, unsupported }; }
    effects.push({ kind: 'create-token', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), power: Number(m[2]), toughness: Number(m[3]), name: named || subtype, typeLine: tokenLine, keywords: kw2.filter(Boolean), colors: tokenColors(typeWords), ...(rules ? { oracleText: rules } : {}), ...(attacking ? { attacking: true, tapped: tappedTok } : {}) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Create (a|an|one|two|three|four|five|\d+) (Treasure|Food|Clue|Blood|Map) tokens?\.?$/i))) {
    const name = m[2], text = TOKEN_TEXT[name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()] ?? '';   // batch 8 review: Blood and Map tokens had no ability text
    effects.push({ kind: 'create-token', amount: numberFromText(m[1]), name, typeLine: `Token Artifact — ${name}`, oracleText: text });   // the subtype too, so "sacrifice a Food" / forage find it
    return { effects, requirements, unsupported };
  }
  if (/^Investigate\.?$/i.test(c)) {
    effects.push({ kind: 'create-token', amount: 1, name: 'Clue', typeLine: 'Token Artifact — Clue', oracleText: '{2}, Sacrifice this artifact: Draw a card.' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Create a token that'?s a copy of (target .+?)(?:, except (.+?))?\.?$/i))) {
    // batch 27 review: the ", except …" rider was dropped (Kiki-Jiki's haste, Helm of the Host's nonlegendary token). The riders the
    // copy can apply are read; any other rider leaves the card by hand.
    const except = m[2] ? copyExceptB137(m[2]) : null;
    if (m[2] && !except) { unsupported.push(c); return { effects, requirements, unsupported }; }
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'copy-token', bind, ...(except ? { except } : {}) });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Double (target creature)'?s power until end of turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'double-power', bind, expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Double the number of ([+-]\d+\/[+-]\d+|\+1\/\+1|-1\/-1|[A-Za-z][A-Za-z -]+) counters? on (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[2].toLowerCase(), m[2]);
    effects.push({ kind: 'double-counter', bind, counter: m[1].trim() });
    return { effects, requirements, unsupported };
  }
  if (/^Exchange your life total with target opponent'?s life total\.?$/i.test(c)) {
    const playerBind = playerRequirement(requirements, 'opponent', 'target opponent');
    effects.push({ kind: 'exchange-life', playerBind });
    return { effects, requirements, unsupported };
  }
  if (/^Attach (?:this Equipment|it) to target creature you control\.?$/i.test(c)) {
    const creatureBind = targetRequirement(requirements, 'target creature you control', 'target creature you control');
    effects.push({ kind: 'attach', equipmentBind: 'sourceId', creatureBind });
    return { effects, requirements, unsupported };
  }
  if (/^Activate only as a sorcery\.?$/i.test(c))
    return { effects, requirements, unsupported };
  if (/^Attach target Equipment you control to target creature you control\.?$/i.test(c)) {
    const equipmentBind = targetRequirement(requirements, 'target equipment you control', 'Equipment you control');
    const creatureBind = targetRequirement(requirements, 'target creature you control', 'Creature you control', { excludeBind: equipmentBind });
    effects.push({ kind: 'attach', equipmentBind, creatureBind });
    return { effects, requirements, unsupported };
  }
  // Control.
  // Batch 89 review: "until the end of your next turn", "until end of combat", "until … leaves the battlefield" were swallowed into the target words and read as
  // permanent control (Wyll, Stilt-Man, Squidnapper). A duration other than "until end of turn" is not read here (the card goes by hand unless a reader takes it).
  if ((m = c.match(/^Gain control of (target .+?)( until end of turn)?\.?$/i)) && !/\buntil\b/i.test(m[1])) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'gain-control', bind, untilEndOfTurn: !!m[2] });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Gain control of (target .+?) until end of turn\. Untap it\. It gains haste until end of turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'gain-control', bind, untilEndOfTurn: true, untap: true, haste: true });
    return { effects, requirements, unsupported };
  }
  // Suspect: "Suspect target creature." / "Suspect it." / "suspect SELFNAME" — it has menace and can't block for as long as it
  // is suspected (until it leaves the battlefield).
  if ((m = c.match(/^(?:you may )?suspect (target creature(?: an opponent controls| you control)?|up to one target creature|it|that creature|SELFNAME)\.?$/i))) {
    let bind = 'sourceId';
    if (/target/i.test(m[1])) { bind = `target${requirements.length}`; requirements.push({ kind: 'target', bind, scope: m[1].replace(/^up to one /i, ''), label: m[1], ...( /^up to one/i.test(m[1]) ? { optional: true } : {}) }); }
    else if (/^(it|that creature)$/i.test(m[1])) bind = 'lastTarget';
    effects.push({ kind: 'suspect', bind });
    return { effects, requirements, unsupported };
  }
  // Scry / surveil.
  if ((m = c.match(/^Scry (one|two|three|four|five|\d+|X)\.?$/i))) {
    const amount = numberFromText(m[1]) ?? m[1].toUpperCase(), bind = `scry${requirements.length}`;
    requirements.push({ kind: 'scry', bind, amount, label: `Scry ${m[1]}` });
    effects.push({ kind: 'scry', scope: 'you', amount, bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Surveil (one|two|three|four|five|\d+|X)\.?$/i))) {
    const amount = numberFromText(m[1]) ?? m[1].toUpperCase(), bind = `surveil${requirements.length}`;
    requirements.push({ kind: 'surveil', bind, amount, label: `Surveil ${m[1]}` });
    effects.push({ kind: 'surveil', scope: 'you', amount, bind });
    return { effects, requirements, unsupported };
  }
  // Mana / shuffle.
  if ((m = c.match(/^Add ((?:\{[WUBRGC]\}){2,})\.?$/i))) {
    const symbols = [...m[1].matchAll(/\{([WUBRGC])\}/gi)].map(x => x[1].toUpperCase());
    const same = symbols.every(x => x === symbols[0]);
    if (same) {
      effects.push({ kind: 'add-mana', amount: symbols.length, color: symbols[0] });
      return { effects, requirements, unsupported };
    }
    // {R}{G}: each colour in turn ("Add {R}{R}{R}{G}{G}{G}.")
    for (const col of [...new Set(symbols)]) effects.push({ kind: 'add-mana', amount: symbols.filter(x => x === col).length, color: col });
    return { effects, requirements, unsupported };
  }
  // Phase 14: "for each charge counter removed this way" (Ventifact Bottle) counts the previous instruction's removals; a "for each"
  // the reader cannot count is not read as "add nothing".
  const addEach = (m = c.match(/^Add (\{[WUBRGC]\}|one mana of any color|one mana of any type)(?: for each (.+))?\.?$/i)) && m[2]
    ? (/^[a-z+\/0-9-]+ counters? removed this way$/i.test(m[2].replace(/\.$/, '')) ? { kind: 'b114-prev', what: 'counters' } : countExprFromPhrase(m[2])) : null;
  // Phase 14: a "for each" the mana reader can't count is read the way "You gain 1 life for each …" reads it (Jeska's Will, Rite of Flame,
  // Neheb): its count, X and any player it targets; otherwise the sentence stays by hand (it used to add nothing).
  if (m && m[2] && addEach == null && !requirements.length && COMPILE_DEPTH < 3) {
    const via = compileEffectText(`You gain 1 life for each ${m[2].replace(/\.$/, '')}.`, { sourceName });
    const last = via.effects[via.effects.length - 1];
    if (via.supported && last?.kind === 'life' && via.effects.slice(0, -1).every(e => e.kind === 'set-x') && /^\{[WUBRGC]\}$/.test(m[1])) {
      for (const e of via.effects.slice(0, -1)) effects.push(e);
      effects.push({ kind: 'add-mana', amount: last.amount, color: m[1][1], colorBind: null });
      requirements.push(...via.requirements);
      return { effects, requirements, unsupported };
    }
  }
  if (m && (!m[2] || addEach != null)) {
    let color = null, colorBind = null;
    if (/^\{/.test(m[1]))
      color = m[1][1];
    else {
      colorBind = `manaColor${requirements.length}`;
      requirements.push({ kind: 'color', bind: colorBind, includeColorless: /any type/i.test(m[1]), label: m[1] });
    }
    effects.push({ kind: 'add-mana', amount: m[2] ? addEach : 1, color, colorBind });
    return { effects, requirements, unsupported };
  }
  if (/^Shuffle(?: your library)?\.?$/i.test(c)) {
    effects.push({ kind: 'shuffle' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target player|You) takes? an extra turn after this one\.?$/i))) {
    const playerBind = /target/i.test(m[1]) ? playerRequirement(requirements, 'player', m[1]) : null;
    effects.push({ kind: 'extra-turn', playerBind });
    return { effects, requirements, unsupported };
  }
  if (/^You may play an additional land this turn\.?$/i.test(c)) {
    effects.push({ kind: 'extra-land-play', amount: 1 });
    return { effects, requirements, unsupported };
  }
  if (/^You may cast spells from your graveyard this turn\.?$/i.test(c)) {
    effects.push({ kind: 'grant-cast-zone', zone: 'graveyard', expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  // "Prevent the next 3 damage that would be dealt to you / to this creature this turn."
  if ((m = c.match(rx(`^Prevent the next (one|two|three|four|five|six|seven|eight|nine|ten|\\d+|X) damage that would be dealt to (you|${selfAny}|this creature) this turn\\.?$`, 'i')))) {
    effects.push({ kind: 'prevent-damage', ...(/^you$/i.test(m[2]) ? { toController: true } : { bind: 'sourceId' }), amount: numberFromText(m[1]) ?? m[1].toUpperCase(), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Prevent the next (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) damage that would be dealt to (any target|target creature|target player|target permanent) this turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[2].toLowerCase(), m[2]);
    effects.push({ kind: 'prevent-damage', bind, amount: numberFromText(m[1]) ?? m[1].toUpperCase(), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  // Stack interaction.
  if ((m = c.match(/^Counter (target (?:([a-z, ]+?) )?spell)(?: unless its controller pays .+)?\.?$/i))) {
    const bind = `stack${requirements.length}`;
    // "target noncreature spell", "target enchantment, instant, or sorcery spell": which spells may be chosen.
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', label: m[1], spellFilter: m[2] ? m[2].replace(/,?\s*or\s+|,\s*/g, '|').toLowerCase() : null });
    effects.push({ kind: 'counter-spell', bind });
    return { effects, requirements, unsupported };
  }
  if (/^Copy target spell\.?$/i.test(c)) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', label: 'target spell' });
    effects.push({ kind: 'copy-stack', bind });
    return { effects, requirements, unsupported };
  }
  // Chosen values attached to a permanent.
  if (/^Choose a color\.?$/i.test(c)) {
    const bind = `color${requirements.length}`;
    requirements.push({ kind: 'color', bind, includeColorless: false, label: 'Choose a color' });
    effects.push({ kind: 'choose-color', colorBind: bind });
    return { effects, requirements, unsupported };
  }
  if (/^Choose a creature type\.?$/i.test(c)) {
    const bind = `creatureType${requirements.length}`;
    requirements.push({ kind: 'creature-type-choice', bind, label: 'Choose a creature type' });
    effects.push({ kind: 'choose-creature-type', bind });
    return { effects, requirements, unsupported };
  }
  // Self references used by keyword reminder text (prowess, evoke, dash …).
  const selfRef = selfAny;
  if ((m = c.match(rx(`^${selfRef} gets ([+-]\\d+)\\/([+-]\\d+) until end of turn\\.?$`, 'i')))) {
    effects.push({ kind: 'pump', bind: 'sourceId', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' });
    return { effects, requirements, unsupported };
  }
  if (rx(`^Sacrifice ${selfRef}\\.?$`, 'i').test(c)) {
    effects.push({ kind: 'sacrifice', bind: 'sourceId' });
    return { effects, requirements, unsupported };
  }
  if (rx(`^Return ${selfRef} to (?:its|their) owner'?s hand\\.?$`, 'i').test(c)) {
    effects.push({ kind: 'bounce', bind: 'sourceId' });
    return { effects, requirements, unsupported };
  }
  // "each" forms (overload and mass effects).
  if ((m = c.match(/^(Destroy|Exile|Return) (?:each|all) (creature|artifact|enchantment|land|planeswalker|permanent|nonland permanent|noncreature permanent)s?( you don['’]?t control| your opponents control)?(?: to (?:its|their) owner(?:['’]s|s['’]?) hands?)?\.?$/i))) {
    const verb = m[1].toLowerCase(), filter = m[2].toLowerCase() === 'noncreature permanent' ? 'noncreature' : m[2].toLowerCase();
    effects.push({ kind: 'zone-each', scope: m[3] ? 'opponents' : 'all', filter, to: verb === 'exile' ? 'exile' : verb === 'return' ? 'hand' : 'graveyard', destroy: verb === 'destroy' });
    return { effects, requirements, unsupported };
  }
  // Marrow Shards, Sandstorm: "deals 1 damage to each attacking creature."
  if ((m = c.match(/^(?:This spell|(?!If\b(?![^,]*? this way,))[^.]+?) deals? (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) damage to each (attacking|blocking|attacking or blocking|tapped|untapped) creature\.?$/i))) {
    const conds = m[2].toLowerCase().split(' or ');
    effects.push({ kind: 'damage-each', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), filter: conds.map(k => `creature|${k}`).join(' or '), creatures: 'all', players: null, sourceName });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(?:This spell|(?!If\b(?![^,]*? this way,))[^.]+?) deals? (one|two|three|four|five|six|seven|eight|nine|ten|\d+|X) damage to each (creature|creature and planeswalker|creature and each planeswalker)( you don['’]?t control| your opponents control)?(?: and each (player|opponent))?\.?$/i))) {
    effects.push({ kind: 'damage-each', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), filter: /planeswalker/i.test(m[2]) ? 'creature or planeswalker' : 'creature', creatures: m[3] ? 'opponents' : 'all', players: m[4] ? (/opponent/i.test(m[4]) ? 'opponents' : 'all') : null, sourceName });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(new RegExp(`^(?:This spell|${String(sourceName || 'This spell').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|(?!If\\b(?![^,]*? this way,))[^.]+?) deals? (one|two|three|four|five|six|seven|eight|nine|ten|\\d+|X) damage to each (opponent|player)\\.?$`, 'i')))) {   // b129A: the card's own name may hold a period ("Black Waltz No. 3")
    effects.push({ kind: 'damage-each', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), creatures: null, players: /opponent/i.test(m[2]) ? 'opponents' : 'all', sourceName });
    return { effects, requirements, unsupported };
  }
  if (/^You become the monarch\.?$/i.test(c)) {
    effects.push({ kind: 'designation', status: 'Monarch' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^Goad (target .+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'goad', bind });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature[^.]*) gets ([+-]\d+)\/([+-]\d+) until your next turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'pump', bind, power: Number(m[2]), toughness: Number(m[3]), expires: 'your-next-turn' });
    return { effects, requirements, unsupported };
  }
  if ((m = c.match(/^(Target creature[^.]*) can['’]t attack until your next turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'combat-restriction', bind, restriction: 'cant-attack', expires: 'your-next-turn' });
    return { effects, requirements, unsupported };
  }
  if (rx(`^Transform (?:${selfName}|this creature|this permanent|this artifact|this land|this enchantment|it)\\.?$`, 'i').test(c)) {
    effects.push({ kind: 'transform', bind: 'sourceId' });
    return { effects, requirements, unsupported };
  }
  if (/^Damage can['’]t be prevented this turn\.?$/i.test(c)) {
    effects.push({ kind: 'unpreventable' });
    return { effects, requirements, unsupported };
  }
  if (/^Exile all graveyards\.?$/i.test(c) || /^Exile (?:each opponent['’]s graveyard|all opponents['’] graveyards)\.?$/i.test(c)) {   // b114: Kaya's Guile
    effects.push({ kind: 'exile-graveyards', scope: /opponent/i.test(c) ? 'opponents' : 'all' });
    return { effects, requirements, unsupported };
  }
  // "Then sacrifice it" / pronoun continuations used after a source-creature choice.
  if (/^Sacrifice it\.?$/i.test(c)) {
    effects.push({ kind: 'sacrifice', bind: 'lastTarget' });
    return { effects, requirements, unsupported };
  }
  const more = compileMoreClauses(c, { sourceName, selfAny, effects, requirements });
  if (more) return { effects, requirements, unsupported };
  if (compileCatalogClause(c, { sourceName, selfAny, effects, requirements })) return { effects, requirements, unsupported };
  // b120B: fallback readers, tried only when nothing above read the clause (so wordings already supported keep their old reading)
  { const bS = /^(?:untap (?:each|all) |(?:destroy|exile) all |put (?:a|one|two|three|\d+) [+-]1\/[+-]1 counters? on each |(?:each |all )?(?:other )?[a-z, ]*(?:creatures?|permanents?) (?:you control )?(?:with |that)[^,]* (?:gains?|gets?) )/i.test(c) || /^(?:each |all )?(?:other )?[A-Za-z, ]+ you control (?:gains?|gets?) /i.test(c) ? compileSetVerbB120B(c, sourceName) : null; if (bS) { effects.push(...bS.effects); requirements.push(...bS.requirements); return { effects, requirements, unsupported }; } }   // b120B
  { const bI = /^it deals \w+ damage to each opponent and each creature/i.test(c) ? compileItDamageB120B(c, sourceName) : null; if (bI) { effects.push(...bI.effects); return { effects, requirements, unsupported }; } }   // b120B
  { const bB = /^(?:sacrifice (?:a|an) |if you can't|(?:target player|target opponent|each player|each opponent|you) mills? (?:twenty|thirty|forty|fifty) |all non-[a-z]+ creatures get |exile each creature you control\.?$|(?:that player|each player|each opponent|target player|target opponent) sacrifices a non-|(?:target opponent|each opponent|target player) (?:loses|mills) X |your life total becomes half|add an amount of \{[WUBRGC]\} equal to the sacrificed|[A-Z][a-z]+ and [A-Z][a-z]+s you control gain )/i.test(c) ? compileB120B(c, requirements.length, sourceName) : null; if (bB) { effects.push(...bB.effects); requirements.push(...bB.requirements); return { effects, requirements, unsupported }; } }   // b120B
  { const xA5 = QUICK_B125A.test(c) ? compileB125A(c, requirements.length, sourceName) : null; if (xA5) { effects.push(...xA5.effects); requirements.push(...xA5.requirements); return { effects, requirements, unsupported }; } }   // b125A: fallback readers
  unsupported.push(c);
  return { effects, requirements, unsupported };
}
// "creatures you control with power 4 or greater", "green creature that entered this turn", "nontoken creature",
// "creature or planeswalker": a filter for cardMatchesFilter ("creature|power>=4"), or null if not understood.
const COLOR_WORDS = { white: 'w', blue: 'u', black: 'b', red: 'r', green: 'g' };
// "Elves" -> elf, "Allies" -> ally, "Zombies" -> zombie, "Sphinxes" -> sphinx, "Cyclopes" -> cyclops.
const IRREGULAR_NOUNS = { elves: 'elf', wolves: 'wolf', werewolves: 'werewolf', dwarves: 'dwarf', thieves: 'thief', mice: 'mouse', oxen: 'ox', cyclopes: 'cyclops', pegasi: 'pegasus', fungi: 'fungus', octopi: 'octopus', nautili: 'nautilus', geese: 'goose', feet: 'foot', children: 'child', sheep: 'sheep', fish: 'fish', elk: 'elk', moose: 'moose', kithkin: 'kithkin', merfolk: 'merfolk', treefolk: 'treefolk', vedalken: 'vedalken', viashino: 'viashino', kor: 'kor', moonfolk: 'moonfolk', homunculi: 'homunculus', djinn: 'djinn', efreet: 'efreet', cephalid: 'cephalid', myr: 'myr', eldrazi: 'eldrazi', leviathans: 'leviathan', lhurgoyfs: 'lhurgoyf', cyclops: 'cyclops', pegasus: 'pegasus', fungus: 'fungus', octopus: 'octopus', walrus: 'walrus', platypus: 'platypus', hippopotamus: 'hippopotamus', rhinoceros: 'rhinoceros', sphinx: 'sphinx', phoenix: 'phoenix', lynx: 'lynx', fox: 'fox', ox: 'ox', class: 'class', boss: 'boss', glass: 'glass', atlas: 'atlas', bolas: 'bolas', ooze: 'ooze', plains: 'plains', urzas: 'urzas', locus: 'locus', mongoose: 'mongoose', nautilus: 'nautilus', homunculus: 'homunculus', equipment: 'equipment', saprolings: 'saproling', gates: 'gate' };
function singularNoun(w) {
  const s = String(w || '').toLowerCase();
  if (IRREGULAR_NOUNS[s]) return IRREGULAR_NOUNS[s];
  if (/(?:zomb|faer|pix|gen|brown|cook|valkyr|rook|sort|aer|eer|junk|new|hipp|town)ies$/.test(s)) return s.slice(0, -1);
  if (/[^aeiou]ies$/.test(s)) return `${s.slice(0, -3)}y`;
  if (/(?:x|ch|sh|ss|us|z)es$/.test(s)) return s.slice(0, -2);
  if (/(?:ss|us|is)$/.test(s)) return s;
  return s.replace(/s$/, '');
}
function filterFromNoun(phrase) {
  let s = String(phrase || '').toLowerCase().trim().replace(/\.$/, '').replace(/^(?:a|an|each|all|other)\s+/, '');
  const conds = [];
  let m;
  s = s.replace(/\s+(?:you control|your opponents control|an opponent controls|you don'?t control|on the battlefield)\b/, '');
  if (/^creature tokens?$/.test(s)) return 'creature|token';   // b129A
  if ((m = s.match(/\s+with power (\d+) or (greater|less)/))) { conds.push(`power${m[2] === 'greater' ? '>=' : '<='}${m[1]}`); s = s.replace(m[0], ''); }
  if ((m = s.match(/\s+with mana value (\d+) or (greater|less)/))) { conds.push(`mv${m[2] === 'greater' ? '>=' : '<='}${m[1]}`); s = s.replace(m[0], ''); }
  if ((m = s.match(/\s+with (?:a|an|one or more) ([+-]\d+\/[+-]\d+|[a-z]+) counters? on (?:it|them)/))) { conds.push(`counter:${m[1]}`); s = s.replace(m[0], ''); }
  if ((m = s.match(/\s+that entered (?:the battlefield )?this turn/))) { conds.push('entered'); s = s.replace(m[0], ''); }
  s = s.trim();
  if ((m = s.match(/^([a-z]+?)s? or ([a-z]+?)s?$/))) return [`${m[1]} or ${m[2]}`, ...conds].join('|');
  const words = s.split(/\s+/).filter(Boolean);
  const noun = singularNoun(words.pop() || '');
  if (!/^[a-z]+$/.test(noun)) return null;
  for (const w of words) {
    if (COLOR_WORDS[w]) conds.push(`color:${COLOR_WORDS[w]}`);
    else if (w === 'nontoken' || w === 'token') conds.push(w);
    else if (/^non[a-z]+$/.test(w)) conds.push(`non:${w.slice(3)}`);
    else if (['artifact', 'enchantment', 'legendary', 'snow', 'basic', 'land', 'creature'].includes(w)) conds.push(`type:${w}`);
    else return null;
  }
  return [noun, ...conds].join('|');
}
function scopeOfPhrase(phrase) {
  return /your opponents control|an opponent controls|you don'?t control/i.test(phrase) ? 'opponents' : /you control/i.test(phrase) ? 'you' : 'all';
}
const KEYWORD_LIST = s => String(s || '').split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean);

/** More instructions (build 38). Pushes onto effects/requirements and returns true when the sentence is understood. */
function compileMoreClauses(c, { sourceName, selfAny, effects, requirements }) {
  let m;
  const N = '(a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+|X)';
  // Keyword lines that share a line with the spell's text once reminder text is removed.
  if ((m = c.match(/^(?:Split second|Flash|Cleave [^ ]+)\s+([A-Z].+)$/))) {
    const inner = compileSingleClause(m[1], { sourceName });
    if (inner.unsupported.length || !inner.effects.length) return false;
    effects.push(...inner.effects); requirements.push(...inner.requirements); return true;
  }
  // Ability words: "Ferocious — You gain 4 life for each …" (a condition, if any, is read elsewhere).
  if ((m = c.match(/^(?:Ferocious|Morbid|Raid|Revolt|Hellbent|Delirium|Spell mastery|Coven|Formidable|Alliance|Domain|Landfall|Constellation|Magecraft|Valiant|Heroic) — (?!If\b(?![^,]*? this way,))(.+)$/))) {
    const inner = compileSingleClause(m[1], { sourceName });
    if (inner.unsupported.length || !inner.effects.length) return false;
    effects.push(...inner.effects); requirements.push(...inner.requirements); return true;
  }
  // Life.
  if ((m = c.match(rx(`^(?:You )?(gain|lose)s? ${N} life\\.?$`, 'i')))) {
    effects.push({ kind: 'life', scope: 'you', amount: numberFromText(m[2]) ?? m[2].toUpperCase(), deltaSign: /gain/i.test(m[1]) ? 1 : -1 });
    return true;
  }
  if ((m = c.match(rx(`^(You|Each opponent|Each player) (gains?|loses?) ${N} life for each (.+?)\\.?$`, 'i')))) {
    const per = numberFromText(m[3]) ?? 1, what = m[4];
    let of;
    if (/^spell you'?ve cast this turn$/i.test(what)) of = { kind: 'spells-cast-this-turn' };
    else if ((m[5] = (what.match(/^([a-z]+) counter on (?:it|.+)$/i) || [])[1])) of = { kind: 'source-counters', counter: m[5] };
    else if (/destroyed this way$/i.test(what)) of = { kind: 'binding', bind: 'movedThisWay' };
    else { const f = filterFromNoun(what); if (!f) return false; of = { kind: 'count', zone: 'battlefield', filter: f, all: scopeOfPhrase(what) === 'all' && !/you control/i.test(what) && /on the battlefield/i.test(what) }; }
    effects.push({ kind: 'life', scope: scopeFromSubject(m[1]), amount: { kind: 'times', n: per, of }, deltaSign: /gain/i.test(m[2]) ? 1 : -1 });
    return true;
  }
  if ((m = c.match(/^You (gain|lose) life equal to (the number of .+|the greatest power among .+|the greatest toughness among .+)\.?$/i))) {
    const amount = amountExpr(m[2]);
    if (amount == null) return false;
    effects.push({ kind: 'life', scope: 'you', amount, deltaSign: /gain/i.test(m[1]) ? 1 : -1 });
    return true;
  }
  // Draw / mill with "a".
  if ((m = c.match(/^(You|Target player|Target opponent|Each player|Each opponent) mills? (?:a card|that many cards)\.?$/i))) {
    const scope = scopeFromSubject(m[1]), e = { kind: 'mill', scope: scope.startsWith('target-') ? 'you' : scope, amount: /that many/i.test(c) ? { kind: 'binding', bind: 'eventAmount' } : 1 };
    if (scope.startsWith('target-')) e.bind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    effects.push(e);
    return true;
  }
  if ((m = c.match(/^You and (target opponent|target player) each draw (a|one|two|three) cards?\.?$/i))) {
    const n = numberFromText(m[2]);
    effects.push({ kind: 'draw', scope: 'you', amount: n });
    effects.push({ kind: 'draw', scope: 'you', amount: n, bind: playerRequirement(requirements, /opponent/i.test(m[1]) ? 'opponent' : 'player', m[1]) });
    return true;
  }
  // Sacrifice "of their choice", "nontoken creature", "creature or planeswalker", "each other player".
  if ((m = c.match(/^(You|Each player|Each opponent|Each other player|Target player|Target opponent) sacrifices? (a|an|one|two|three|four|five|six|seven|eight|nine|ten|thirteen|\d+) ((?:nontoken )?(?:creature|artifact|enchantment|land|permanent)s?(?: or planeswalkers?)?|creature tokens?)(?: of their choice)?\.?$/i))) {
    const scope = /each other player/i.test(m[1]) ? 'each-opponent' : scopeFromSubject(m[1]), amount = numberFromText(m[2]);
    const filter = filterFromNoun(m[3]);
    if (!filter) return false;
    const e = { kind: 'sacrifice-many', scope: scope.startsWith('target-') ? 'you' : scope, amount, filter };
    if (scope.startsWith('target-')) e.playerBind = playerRequirement(requirements, scope === 'target-opponent' ? 'opponent' : 'player', m[1]);
    e.bind = cardSelectionRequirement(requirements, { scope: scope === 'each-opponent' ? 'each-opponent' : scope === 'each-player' ? 'each-player' : scope === 'you' ? 'you' : 'target', filter, amount, label: `Choose ${m[3].toLowerCase()} to sacrifice`, playerBind: e.playerBind || null });
    effects.push(e);
    return true;
  }
  // Untap / tap / goad everything of a kind.
  if ((m = c.match(/^(Tap|Untap) all (nonland permanents|creatures|artifacts|lands|permanents) (you control|your opponents control|an opponent controls)\.?$/i))) {
    effects.push({ kind: m[1].toLowerCase() === 'tap' ? 'tap-each' : 'untap-each', scope: /opponent/i.test(m[3]) ? 'opponents' : 'you', filter: m[2].toLowerCase().replace(/s$/, '') });
    return true;
  }
  // Monstrosity of the Lake: "… then put a stun counter on each of those creatures." (the ones just tapped)
  if ((m = c.match(/^put an? ([a-z+\/0-9-]+) counter on each of those creatures\.?$/i))) {
    effects.push({ kind: 'counter-those', counter: m[1].toLowerCase() });
    return true;
  }
  if (/^Goad all creatures (?:you don'?t control|your opponents control)\.?$/i.test(c)) {
    effects.push({ kind: 'goad-each', scope: 'opponents' });
    return true;
  }
  // Self: untap, fight, double counters, return from the graveyard.
  if (rx(`^Untap ${selfAny}\\.?$`, 'i').test(c)) { effects.push({ kind: 'untap', bind: 'sourceId' }); return true; }
  if (rx(`^Tap ${selfAny}\\.?$`, 'i').test(c)) { effects.push({ kind: 'tap', bind: 'sourceId' }); return true; }
  if ((m = c.match(rx(`^${selfAny} fights (another target creature|target creature(?: you don'?t control)?)\\.?$`, 'i')))) {
    const targetBind = targetRequirement(requirements, m[1].toLowerCase(), m[1], { notSource: true });
    effects.push({ kind: 'fight', sourceBind: 'sourceId', targetBind });
    return true;
  }
  if ((m = c.match(rx(`^Double the number of ([+-]\\d+\\/[+-]\\d+|[a-z]+) counters on (${selfAny}|it)\\.?$`, 'i')))) {
    // batch 31 review: "Whenever equipped / enchanted / a creature you control … attacks, double the number of +1/+1 counters on it" (Fractal
    // Harness, Seismic Tutelage, Byrke): "it" is the event's creature (the source itself when there is no event).
    effects.push({ kind: 'double-counter', bind: /^it$/i.test(m[2]) ? 'eventCard' : 'sourceId', counter: m[1] });
    return true;
  }
  if ((m = c.match(/^Double the number of ([+-]\d+\/[+-]\d+|[a-z]+) counters on each (creature|permanent) you control\.?$/i))) {
    effects.push({ kind: 'double-counter-each', scope: 'you', filter: m[2].toLowerCase(), counter: m[1] });
    return true;
  }
  if ((m = c.match(/^Return (?:this card|this creature card|it) from your graveyard to the battlefield( tapped)?( with a finality counter on it)?\.?$/i))) {
    effects.push({ kind: 'return-self-graveyard', tapped: !!m[1], ...(m[2] ? { withCounter: 'finality' } : {}) });
    return true;
  }
  // Mass power/toughness and keywords.
  if ((m = c.match(/^(?:Creatures|Each creature) your opponents control gets? ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'opponents', filter: 'creature', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' });
    return true;
  }
  if ((m = c.match(/^Each creature gets ([+-](?:\d+|X))\/([+-](?:\d+|X)) until end of turn\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'all', filter: 'creature', power: m[1], toughness: m[2], expires: 'cleanup' });
    return true;
  }
  // "Each creature you control with power 4 or greater gets +1/+1 and gains trample until end of turn." (Goreclaw)
  if ((m = c.match(/^Each (.+?) gets? ([+-]\d+)\/([+-]\d+)(?: and gains? ([a-z ,]+?))? until end of turn\.?$/i))) {
    const filter = filterFromNoun(m[1]);
    if (!filter) return false;
    const scope = scopeOfPhrase(m[1]);
    const other = /^other\b/i.test(m[1]) ? { exceptSource: true } : {};   // b128C: "Each other creature gets -1/-1" (Massacre Girl) leaves the source out
    effects.push({ kind: 'pump-each', scope, filter, power: Number(m[2]), toughness: Number(m[3]), expires: 'cleanup', ...other });
    for (const keyword of KEYWORD_LIST(m[4])) effects.push({ kind: 'grant-keyword-each', scope, filter, keyword, expires: 'cleanup', ...other });
    return true;
  }
  // "Creatures you control gain trample and get +X/+X until end of turn" (Craterhoof; X comes from "where X is …").
  if ((m = c.match(/^(?:Until end of turn, )?creatures you control gain ([a-z ,]+?) and get ([+-](?:\d+|X))\/([+-](?:\d+|X))(?: until end of turn)?\.?$/i))) {
    for (const keyword of KEYWORD_LIST(m[1])) effects.push({ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword, expires: 'cleanup' });
    effects.push({ kind: 'pump-each', scope: 'you', filter: 'creature', power: m[2], toughness: m[3], expires: 'cleanup' });
    return true;
  }
  if ((m = c.match(/^(?:Until end of turn, )?creatures you control get ([+-](?:\d+|X))\/([+-](?:\d+|X)) and gain ([a-z ,]+?)(?: until end of turn)?\.?$/i))) {
    effects.push({ kind: 'pump-each', scope: 'you', filter: 'creature', power: m[1], toughness: m[2], expires: 'cleanup' });
    for (const keyword of KEYWORD_LIST(m[3])) effects.push({ kind: 'grant-keyword-each', scope: 'you', filter: 'creature', keyword, expires: 'cleanup' });
    return true;
  }
  if ((m = c.match(/^(Permanents|Creatures) your opponents control lose ([a-z ,]+?) until end of turn\.?$/i))) {
    for (const keyword of KEYWORD_LIST(m[2])) effects.push({ kind: 'grant-keyword-each', scope: 'opponents', filter: m[1].toLowerCase().replace(/s$/, ''), keyword, enabled: false, expires: 'cleanup' });
    return true;
  }
  if (/^Double the power and toughness of each creature you control until end of turn\.?$/i.test(c)) {
    effects.push({ kind: 'double-pt-each', scope: 'you', expires: 'cleanup' });
    return true;
  }
  if ((m = c.match(/^(Target creature[^.]*) gets ([+-])1\/([+-])1 until end of turn for each (.+?)\.?$/i))) {
    const filter = filterFromNoun(m[4]);
    if (!filter) return false;
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'set-x', amount: { kind: 'count', zone: 'battlefield', filter } }, { kind: 'pump', bind, power: `${m[2]}X`, toughness: `${m[3]}X`, expires: 'cleanup' });
    return true;
  }
  if ((m = c.match(/^(Target creature[^.]*) gets ([+-]X)\/([+-]X) until end of turn\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'pump', bind, power: m[2], toughness: m[3], expires: 'cleanup' });
    return true;
  }
  // Counters on many.
  if ((m = c.match(/^Put (a|an|one|two|three|\d+) ([+-]\d+\/[+-]\d+|[a-z]+) counters? on each (.+?)\.?$/i)) && !/^of /i.test(m[3])) {
    const filter = filterFromNoun(m[3]);
    if (!filter) return false;
    effects.push({ kind: 'counter-each', scope: scopeOfPhrase(m[3]), filter, counter: m[2], amount: numberFromText(m[1]), ...(/^(?:each |all )?other\b/i.test(m[3]) ? { other: true } : {}) });
    return true;
  }
  if ((m = c.match(/^Put (a|an|one|two|three|\d+) ([+-]\d+\/[+-]\d+|[a-z]+) counters? on each of up to (two|three|four|\d+) target (.+?)\.?$/i))) {
    const max = numberFromText(m[3]), bind = `multi${requirements.length}`;
    requirements.push({ kind: 'multi-target', bind, scope: `target ${m[4]}`, min: 0, max, label: `Choose up to ${max} ${m[4]}` });
    effects.push({ kind: 'counter-many', bind, counter: m[2], amount: numberFromText(m[1]) });
    return true;
  }
  if ((m = c.match(/^(Exile|Destroy|Tap|Untap) up to (two|three|four|\d+) target (.+?)\.?$/i))) {
    const max = numberFromText(m[2]), bind = `multi${requirements.length}`;
    requirements.push({ kind: 'multi-target', bind, scope: `target ${m[3]}`, min: 0, max, label: `Choose up to ${max} ${m[3]}` });
    effects.push({ kind: `${m[1].toLowerCase()}-many`, bind });
    return true;
  }
  // Mass removal with a condition, graveyards.
  if ((m = c.match(/^Destroy all (creatures) with power (\d+) or (greater|less)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: `creature|power${m[3].toLowerCase() === 'greater' ? '>=' : '<='}${m[2]}`, to: 'graveyard', destroy: true });
    return true;
  }
  if ((m = c.match(/^Destroy each (nonland permanent|creature|artifact|permanent) with mana value (\d+) or (less|greater)\.?$/i))) {
    effects.push({ kind: 'zone-each', scope: 'all', filter: `${m[1].toLowerCase()}|mv${m[3].toLowerCase() === 'less' ? '<=' : '>='}${m[2]}`, to: 'graveyard', destroy: true });
    return true;
  }
  if ((m = c.match(/^Return all (land|creature|artifact|enchantment|permanent) cards from your graveyard to the battlefield( tapped)?\.?$/i))) {
    effects.push({ kind: 'graveyard-zone-each', scope: 'you', filter: m[1].toLowerCase(), to: 'battlefield', tapped: !!m[2] });
    return true;
  }
  if ((m = c.match(/^Put all (creature|artifact|land|permanent) cards from all graveyards onto the battlefield under your control\.?$/i))) {
    effects.push({ kind: 'graveyard-zone-each', scope: 'all', filter: m[1].toLowerCase(), to: 'battlefield', underYourControl: true });
    return true;
  }
  if ((m = c.match(/^Put (target card) from a graveyard on top of its owner'?s library\.?$/i))) {
    const bind = `grave${requirements.length}`;
    requirements.push({ kind: 'graveyard-target', bind, scope: 'target card', label: 'target card in a graveyard' });
    effects.push({ kind: 'move-zone', bind, to: 'library', position: 'top' });
    return true;
  }
  if ((m = c.match(/^Return (another target|target) (.+? card(?: with [^.]+?)?) from your graveyard to (your hand|the battlefield)( tapped)?\.?$/i))) {
    const bind = `grave${requirements.length}`;
    requirements.push({ kind: 'graveyard-target', bind, scope: `${m[1].toLowerCase()} ${m[2].toLowerCase()} in your graveyard`, label: `${m[1]} ${m[2]} in your graveyard` });
    effects.push({ kind: 'return-from-graveyard', bind, to: /hand/i.test(m[3]) ? 'hand' : 'battlefield', tapped: !!m[4] });
    return true;
  }
  // Damage to a wider set of targets ("target creature or planeswalker an opponent controls", "target attacking or blocking creature").
  if ((m = c.match(rx(`^(?:This spell|${selfAny}|It|(?!If\\b(?![^,]*? this way,))[A-Z][^.]*?) deals? (one|two|three|four|five|six|seven|eight|nine|ten|\\d+|X) damage to (target [^.]+?)\\.?$`, 'i')))) {
    const bind = targetRequirement(requirements, m[2].toLowerCase(), m[2]);
    effects.push({ kind: 'damage', amount: numberFromText(m[1]) ?? m[1].toUpperCase(), bind, sourceName });
    return true;
  }
  if ((m = c.match(/^(?:This spell|(?!If\b(?![^,]*? this way,))[^.]+?) deals? X damage to each (creature|creature and each player|player|opponent)\.?$/i))) {
    effects.push({ kind: 'damage-each', amount: 'X', filter: 'creature', creatures: /creature/i.test(m[1]) ? 'all' : null, players: /player/i.test(m[1]) ? 'all' : /opponent/i.test(m[1]) ? 'opponents' : null, sourceName });
    return true;
  }
  // "… deals damage equal to that creature's power to any target" (Terror of the Peaks): the creature that caused the trigger.
  if ((m = c.match(/^(?:This creature|It|(?!If\b(?![^,]*? this way,))[A-Z][^.]*?) deals damage equal to that creature'?s power to (any target|target [^.]+?)\.?$/i))) {
    const bind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'damage', amount: { kind: 'event-card-power' }, bind, sourceName });
    return true;
  }
  // Tokens: "a number of … equal to Krenko's power", "that many Treasure tokens", "a Food token or a Treasure token".
  if ((m = c.match(/^Create a number of (\d+)\/(\d+) ([^.]*?) creature tokens equal to (?:its|this creature'?s|[A-Z][^']*'s) power\.?$/i))) {
    const subtype = (m[3].match(/([A-Z][A-Za-z'-]+)$/) || [])[1] || 'Creature';
    effects.push({ kind: 'create-token', amount: { kind: 'source-power' }, power: Number(m[1]), toughness: Number(m[2]), name: subtype, typeLine: `Token Creature — ${subtype}`, colors: tokenColors(m[3]) });
    return true;
  }
  if ((m = c.match(/^Create that many (Treasure|Food|Clue) tokens\.?$/i))) {
    const name = m[1], text = name === 'Treasure' ? '{T}, Sacrifice this artifact: Add one mana of any color.' : name === 'Clue' ? '{2}, Sacrifice this artifact: Draw a card.' : '{2}, {T}, Sacrifice this artifact: You gain 3 life.';
    effects.push({ kind: 'create-token', amount: { kind: 'binding', bind: 'eventAmount' }, name, typeLine: `Token Artifact — ${name}`, oracleText: text });
    return true;
  }
  if (/^Create a Food token or a Treasure token\.?$/i.test(c)) {
    const bind = `tokenKind${requirements.length}`;
    requirements.push({ kind: 'choose-text', bind, options: ['Food', 'Treasure'], label: 'Create which token?' });
    effects.push({ kind: 'create-token', chooseBind: bind, amount: 1, name: 'Food', typeLine: 'Token Artifact — Food', oracleText: '{2}, {T}, Sacrifice this artifact: You gain 3 life.',
      alt: { Treasure: { name: 'Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.' } } });
    return true;
  }
  // Stack: "Counter target spell with mana value 1." "Counter target spell if it's blue." (Pyroblast: only a blue spell is worth it).
  if ((m = c.match(/^Counter target spell with mana value (\d+)\.?$/i))) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', label: `target spell with mana value ${m[1]}`, spellFilter: `mv=${m[1]}` });
    effects.push({ kind: 'counter-spell', bind });
    return true;
  }
  if ((m = c.match(/^Counter target spell with mana value (\d+) or less\.?$/i))) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', label: `target spell with mana value ${m[1]} or less`, spellFilter: `mv<=${m[1]}` });
    effects.push({ kind: 'counter-spell', bind });
    return true;
  }
  // Disallow, Voidslime: "Counter target spell, activated ability, or triggered ability."
  if (/^Counter target spell, activated ability, or triggered ability\.?$/i.test(c)) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'any', label: 'target spell, activated ability, or triggered ability' });
    effects.push({ kind: 'counter-any', bind });
    return true;
  }
  // Rebuff the Wicked, Turn Aside: "Counter target spell that targets a permanent you control."
  if (/^Counter target spell that targets a permanent you control\.?$/i.test(c)) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', targetsYours: true, label: 'target spell that targets a permanent you control' });
    effects.push({ kind: 'counter-spell', bind });
    return true;
  }
  // Stifle: "Counter target activated or triggered ability." (mana abilities never use the stack here)
  if ((m = c.match(/^Counter target (activated or triggered ability|activated ability|triggered ability)\.?$/i))) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'ability', label: `target ${m[1]}`, abilityKind: /^activated ability$/i.test(m[1]) ? 'ability' : /^triggered ability$/i.test(m[1]) ? 'trigger' : null });
    effects.push({ kind: 'counter-ability', bind });
    return true;
  }
  if ((m = c.match(/^Counter target spell if it'?s (white|blue|black|red|green)\.?$/i))) {
    const bind = `stack${requirements.length}`;
    requirements.push({ kind: 'stack-target', bind, scope: 'spell', label: `target ${m[1].toLowerCase()} spell`, spellFilter: m[1].toLowerCase() });
    effects.push({ kind: 'counter-spell', bind });
    return true;
  }
  // Equipment entering: "attach it to target legendary creature you control" (Mithril Coat).
  if ((m = c.match(rx(`^Attach (?:${selfAny}|it) to (target [^.]*creature you control)\\.?$`, 'i')))) {
    const creatureBind = targetRequirement(requirements, m[1].toLowerCase(), m[1]);
    effects.push({ kind: 'attach', equipmentBind: 'sourceId', creatureBind });
    return true;
  }
  // Rancor: "return it to its owner's hand" from the graveyard.
  if (rx(`^Return (?:it|this card|${selfAny}) to its owner'?s hand\\.?$`, 'i').test(c)) { effects.push({ kind: 'return-self-hand', ...(/^Return it\b/i.test(c) ? { it: true } : {}) }); return true; }
  if (/^(?:You )?draws? an additional card\.?$/i.test(c)) { effects.push({ kind: 'draw', scope: 'you', amount: 1 }); return true; }
  if (rx(`^(?:It|${selfAny}) can'?t be blocked this turn\\.?$`, 'i').test(c)) { effects.push({ kind: 'combat-restriction', bind: 'sourceId', restriction: 'cant-be-blocked', expires: 'cleanup' }); return true; }
  if ((m = c.match(/^Create X (Treasure|Food|Clue) tokens\.?$/i))) {
    const name = m[1], text = name === 'Treasure' ? '{T}, Sacrifice this artifact: Add one mana of any color.' : name === 'Clue' ? '{2}, Sacrifice this artifact: Draw a card.' : '{2}, {T}, Sacrifice this artifact: You gain 3 life.';
    effects.push({ kind: 'create-token', amount: 'X', name, typeLine: `Token Artifact — ${name}`, oracleText: text });
    return true;
  }
  // Turn-long rules changes.
  if (/^Prevent all combat damage that would be dealt this turn\.?$/i.test(c)) { effects.push({ kind: 'prevent-combat', scope: 'all' }); return true; }
  if (/^Prevent all combat damage that would be dealt to you this turn\.?$/i.test(c)) { effects.push({ kind: 'prevent-combat', scope: 'you' }); return true; }
  if (/^Prevent all combat damage that would be dealt to and dealt by (?:it|that creature) this turn\.?$/i.test(c)) { effects.push({ kind: 'prevent-combat', scope: 'card', bind: 'lastTarget' }); return true; }
  if (/^You have no maximum hand size(?: for the rest of the game)?\.?$/i.test(c)) { effects.push({ kind: 'no-max-hand-size' }); return true; }
  if ((m = c.match(/^Your opponents can'?t cast (noncreature )?spells this turn\.?$/i))) { effects.push({ kind: 'cast-lock', scope: 'opponents', noncreature: !!m[1] }); return true; }
  if (/^You may cast spells this turn as though they had flash\.?$/i.test(c)) { effects.push({ kind: 'flash-permission' }); return true; }
  if (/^The next spell you cast this turn can'?t be countered\.?$/i.test(c)) { effects.push({ kind: 'next-uncounterable' }); return true; }
  if (/^Spells you control can'?t be countered this turn\.?$/i.test(c)) { effects.push({ kind: 'uncounterable-turn' }); return true; }
  if (/^Put your commander into your hand from the command zone\.?$/i.test(c)) { effects.push({ kind: 'commander-to-hand' }); return true; }
  // Event creature: "it gains haste until end of turn" in a trigger about another creature (Dragon Tempest).
  if ((m = c.match(/^(?:It|That creature) gains? ([a-z ,]+?) until end of turn\.?$/i))) {
    for (const keyword of KEYWORD_LIST(m[1])) effects.push({ kind: 'grant-keyword', bind: 'eventCard', keyword, enabled: true, expires: 'cleanup' });
    return true;
  }
  return false;
}
function mergeCompiled(parts) {
  const effects = [], requirements = [], unsupported = [];
  for (const p of parts) {
    effects.push(...p.effects);
    requirements.push(...p.requirements);
    unsupported.push(...p.unsupported);
  }
  return { effects, requirements, unsupported };
}
function compileThenClause(clause, opts) {
  { const t26 = compileThenB126B(clause, opts?.sourceName, (t, o) => compileEffectText(t, o)); if (t26) return t26; }   // b126B: Roiling Terrain (the second half reads what the first destroyed)
  const pieces = clause.split(/\bthen\b/i).map(x => normalizeClause(x.replace(/^,\s*/, '').replace(/,\s*$/, ''))).filter(Boolean);
  if (pieces.length < 2)
    return null;
  const compiled = pieces.map(p => compileSingleClause(p, opts));
  // Special pronoun bridge: "Target creature you control deals ... Then sacrifice it."
  if (compiled[0]?.effects?.some(e => e.kind === 'damage-from-selected-creature') && /^sacrifice it\.?$/i.test(pieces[1])) {
    const src = compiled[0].effects.find(e => e.kind === 'damage-from-selected-creature');
    compiled[0].effects.push({ kind: 'sacrifice', bind: src.sourceBind });
    compiled.splice(1, 1);
  }
  // "Put a +1/+1 counter on ~, then it deals damage equal to its power to any target." (Captain Ripley Vance): "it" is the creature the counter went on, not the event's card (build 111).
  if (compiled[0]?.effects?.some(e => e.kind === 'counter' && e.bind === 'sourceId') && compiled[1]?.effects?.[0]?.kind === 'damage-from-selected-creature' && compiled[1].effects[0].sourceBind === 'b101It')
    compiled[1].effects[0] = { ...compiled[1].effects[0], sourceBind: 'sourceId' };
  thenBridgeB115B(pieces, compiled);   // b115B
  return mergeCompiled(compiled);
}
function compileAndClause(clause, opts) {
  const text = clause.replace(/\.$/, '');
  let at = text.indexOf(' and ');
  while (at > 0) {
    const left = text.slice(0, at).trim(), right = text.slice(at + 5).trim();
    const variants = [right, `You ${right}`, right.replace(/^you /i, '')].map(r => r.charAt(0).toUpperCase() + r.slice(1));
    // "Ellie deals 2 damage to target player and gains indestructible until end of turn.": the same subject as the first half.
    const subj = left.match(/^(.+?) deals? \w+ damage\b/i)?.[1];
    if (subj && /^(?:gains?|has) /i.test(right) && !/\btarget\b/i.test(subj)) variants.unshift(`${subj} ${right}`);
    let a = compileSingleClause(`${left}.`, opts);
    // "Target creature gains trample and gets +X/+0 until end of turn.": the duration at the end covers both halves.
    if ((a.unsupported.length || !a.effects.length) && / until end of turn$/i.test(right) && !/until end of turn/i.test(left)) a = compileSingleClause(`${left} until end of turn.`, opts);
    // "Target player sacrifices a creature and loses 10 life." / "Each opponent discards a card and loses 2 life.": the
    // second half has no subject of its own, so it is the same player's (never "you").
    const other = left.match(/^(Target player|Target opponent|Each opponent|Each player|Each other player)\b/i);
    if (other && /^(?:loses|gains|draws|discards|mills|sacrifices|creates|exiles|reveals|puts|gets|shuffles|scries|surveils|returns|takes)\b/.test(right)) {
      if (!a.unsupported.length && a.effects.length) {
        const b = compileSingleClause(`${other[1]} ${right}.`, opts);
        const pa = a.requirements.find(r => r.kind === 'player'), pb = b.requirements.find(r => r.kind === 'player');
        if (!b.unsupported.length && b.effects.length && !!pa === !!pb) {
          const offset = a.requirements.length;
          const renamed = offset && b.requirements.length ? JSON.parse(JSON.stringify(b).replace(/"(target|grave|player|discardCards|cards|number|color)(\d+)"/g, (_, k, n) => `"${k}${Number(n) + offset + 10}"`)) : b;
          const pr = renamed.requirements.find(r => r.kind === 'player');
          const same = o => (pr ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === pr.bind ? pa.bind : v])) : o);
          return { effects: [...a.effects, ...renamed.effects.map(same)], requirements: [...a.requirements, ...renamed.requirements.filter(r => r !== pr).map(same)], unsupported: [] };
        }
      }
      at = text.indexOf(' and ', at + 5);
      continue;
    }
    // "Target creature gets +1/+0 until end of turn and can't be blocked this turn.": the second half is about the same target.
    const one = a.requirements.length === 1 && a.requirements[0].kind === 'target' && /^target [a-z' ]*creature/i.test(a.requirements[0].scope || '') ? a.requirements[0] : null;
    if (one && !a.unsupported.length && a.effects.length && /^(?:can'?t|gains?|gets?|loses?|must|attacks?|blocks?|doesn'?t|becomes?|has) /i.test(right) && !/\btarget\b/i.test(right)) {
      const b = compileSingleClause(`Target creature ${right}.`, opts);
      const tbs = b.requirements.filter(r => r.kind === 'target'), tb = tbs.length === 1 && b.requirements.every(r => r === tbs[0] || (r.kind === 'number' && r.bind === 'X')) ? tbs[0] : null;
      if (!b.unsupported.length && b.effects.length && tb) return { effects: [...a.effects, ...b.effects.map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v === tb.bind ? one.bind : v])))], requirements: [...a.requirements, ...b.requirements.filter(r => r !== tb)], unsupported: [] };
    }
    if (!a.unsupported.length && a.effects.length) {
      for (const v of variants) {
        const b = compileSingleClause(`${v}.`, opts);
        if (!b.unsupported.length && b.effects.length) {
          // Keep requirement binds unique across the two halves.
          const offset = a.requirements.length;
          if (offset && b.requirements.length) {
            const again = { effects: [], requirements: [...a.requirements], unsupported: [] };
            const json = JSON.stringify(b);
            const renamed = JSON.parse(json.replace(/"(target|grave|player|discardCards|cards|number|color)(\d+)"/g, (_, k, n) => `"${k}${Number(n) + offset + 10}"`));
            again.effects.push(...a.effects, ...renamed.effects);
            again.requirements.push(...renamed.requirements);
            return again;
          }
          if (/\b(?:it|that creature|that permanent)\b/i.test(right) && a.requirements.filter(r => r.kind === 'target').length === 1) {
            const t1 = a.requirements.find(r => r.kind === 'target');
            for (const e of b.effects) for (const k of ['bind', 'targetBind']) if (e[k] === 'eventCard' || e[k] === 'lastTarget' || e[k] === 'thatCard') e[k] = t1.bind;
          }
          return mergeCompiled([a, b]);
        }
      }
    }
    at = text.indexOf(' and ', at + 5);
  }
  return null;
}
// "It gains hexproof until end of turn." "Untap it." "Exile that creature." — the same instruction, about the
// card an earlier sentence targeted (Snakeskin Veil, Dispatch). Returns a compiled part, or null.
function bridgePronoun(clause, parts, sourceName) {
  clause = clause.replace(/^(?:Ferocious|Morbid|Raid|Revolt|Formidable|Delirium|Threshold|Metalcraft|Hellbent) — (?=That creature also )/, '').replace(/^(That creature) also (gains? )/i, '$1 $2');   // b129A: Temur Battle Rage "Ferocious — That creature also gains trample … if …"
  if (/\b(?:this|target)\b/i.test(clause)) return null;
  const pronoun = /^(?:It|That (?:creature|permanent|card)) /i.test(clause) ? clause.replace(/^(?:It|That (?:creature|permanent|card)) /i, 'Target creature ')
    : /\b(?:it|that creature|that permanent)\.?$/i.test(clause) && !/^(?:Sacrifice|Return) it\.?$/i.test(clause) ? clause.replace(/\b(?:it|that creature|that permanent)(\.?)$/i, 'target creature$1') : null;
  const earlier = pronoun && [...parts].reverse().flatMap(p => [...(p.requirements || [])].reverse()).find(r => r.kind === 'target' || r.kind === 'choose-permanent');
  if (!earlier) return null;
  const c = compileSingleClause(pronoun, { sourceName });
  const own = c.requirements.filter(r => r.kind === 'target');
  if (c.unsupported.length || !c.effects.length || own.length !== 1 || c.requirements.length !== 1) return null;
  const rebind = e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v === own[0].bind ? earlier.bind : v]));
  const optional = parts.some(p => p.effects.some(e => e.optionalTarget && e.bind === earlier.bind)) || earlier.optional;
  return { effects: c.effects.map(e => ({ ...rebind(e), ...(optional ? { optionalTarget: true } : {}) })), requirements: [], unsupported: [] };
}
// Compiling is pure (the same text and name always give the same result), and the screen asks again and again, so
// results are kept; each caller gets its own copy because some callers adjust the effects they receive.
const THAT_MANY_SETTERS_B115 = new Set(['discard-hand', 'b101-discard-chosen', 'exchange-life']);
const COMPILE_CACHE = new Map();
let NO_PERMIT_B114 = false;   // set while a text is read again without the batch 2 permission reading (see the post-check below)
// batch 57 review: checks on every finished reading, the whole-text readers included (they return before the inner post-checks).
let OUTER_DEPTH_B57R = 0;
export function compileEffectText(text, opts = {}) {
  OUTER_DEPTH_B57R++;
  try {
    // batch 65 review: "protection from black and from red" read the second as a keyword "from red" (Nivea's Akroma token, grants).
    if (typeof text === 'string' && /protection from [a-z]+ and from [a-z]+/i.test(text)) text = text.replace(/protection from ([a-z]+) and from ([a-z]+)/gi, 'protection from $1 and protection from $2');
    // batch 71 review: Szat's Will. X is read from the creature cards in those graveyards before they are exiled.
    const szat = typeof text === 'string' && text.trim().match(/^Exile all opponents['’] graveyards, then create X (.+?), where X is the greatest power among creature cards exiled this way\.?$/i);
    if (szat) {
      const made = compileEffectTextB57R(`Create X ${szat[1]}.`, opts);
      if (made?.supported && (made.requirements || []).every(q => q.kind === 'number' && q.bind === 'X') && made.effects?.[0]?.kind === 'create-token')
        return { ...made, requirements: [], effects: [{ kind: 'set-x', amount: { kind: 'b101-n', who: 'opponents', zone: 'graveyard', alts: [{ types: ['creature'], subs: [] }], adj: [], greatest: 'power' } }, { kind: 'exile-graveyards', scope: 'opponents' }, ...made.effects] };
    }
    // batch 73 review: "Counter target spell unless its controller pays {1} for each …" (Rune Snag, Spell Stutter, Countervailing Winds…) countered with no payment offered.
    const scal = typeof text === 'string' && text.trim().match(/^(?:[A-Z][a-z]+ — )?(Counter target (?:[a-z]+ )?spell unless its controller pays) \{(\d+)\}(?: plus an additional \{(\d+)\})? for each (.+?)\.$/);
    if (scal) {
      const made = compileEffectTextB57R(`${scal[1]} {X}, where X is the number of ${scal[4]}.`, opts);
      const setX = made?.supported ? (made.effects || []).find(e => e.kind === 'set-x') : null;
      if (!setX || !(made.effects || []).some(e => e.kind === 'unless-pays')) return { effects: [], requirements: [], unsupported: [text], supported: false };
      const per = Number(scal[3] ?? scal[2]), base = scal[3] != null ? Number(scal[2]) : 0;
      return { ...made, effects: made.effects.map(e => (e === setX ? { ...e, amount: { kind: 'sum', parts: [base, { kind: 'times', n: per, of: setX.amount }] } } : e)) };
    }
    const volley = compileVolleyB204C(text);   // b204C
    if (volley) return volley;
    let r = compileEffectTextB57R(text, opts);
    // batch 94 review: "Each creature you control deals 1 damage to target creature" dealt the damage once, from the spell (every creature's own damage lost)
    if (r?.supported && typeof text === 'string' && /^Each (?:other )?(?:[a-z]+ )?creatures? (?:you control|your opponents control|target player controls) deals? \d+ damage\b/i.test(text.trim()) && (r.effects || []).some(e => e.kind === 'damage'))
      return { ...r, supported: false, unsupported: [...(r.unsupported || []), String(text)] };
    r = spellBounceB198B(r);   // b198B: "Return target spell to its owner's hand" offered no target (a permanent lookup)
    // batch 73 review: "up to one target creature and up to one target land" became ONE target whose scope swallowed the second (Kiora, Restoration Specialist, Pull from the Deep, Retrieve…): by hand
    if (r?.supported && (r.requirements || []).some(q => /\band up to (?:one|two|three|four|five|\w+) (?:other )?target\b/i.test(q.scope || '')))   // batch 76 review: also "and up to two target lands" (Nissa, Genesis Mage +1)
      return { ...r, supported: false, unsupported: [...(r.unsupported || []), String(text)] };
    // batch 79 review: "gains hexproof from blue and from black" granted the second one as a bare keyword "from black" (no hexproof): keep its head word.
    if (r?.supported && (r.effects || []).some(e => /^grant-keyword(?:-each)?$/.test(e.kind) && /^from /i.test(e.keyword || ''))) {
      let head = null;
      const fx = r.effects.map(e => {
        if (!/^grant-keyword(?:-each)?$/.test(e.kind)) return e;
        const k = String(e.keyword || ''), h = k.match(/^(hexproof|protection|shroud)\b/i);
        if (h) { head = h[1].toLowerCase(); return e; }
        return /^from /i.test(k) && head ? { ...e, keyword: `${head} ${k}` } : e;
      });
      if (fx.some(e => /^grant-keyword(?:-each)?$/.test(e.kind) && /^from /i.test(e.keyword || ''))) return { ...r, supported: false, unsupported: [...(r.unsupported || []), String(text)] };
      r = { ...r, effects: fx };
    }
    // batch 77 review: "Choose a color. Target creature gains protection from the chosen color …" granted the literal keyword "protection from the chosen
    // color", which protects from nothing: the colour is now picked as the spell resolves (b110-pick-color) and applied (b110-grant-protection-choice).
    if (r?.supported && (r.effects || []).some(e => e.kind === 'grant-keyword' && /^protection from the chosen colou?r$/i.test(e.keyword || ''))) {
      const cc = r.effects.find(e => e.kind === 'choose-color'), grants = r.effects.filter(e => e.kind === 'grant-keyword' && /^protection from the chosen colou?r$/i.test(e.keyword || ''));
      if (!cc || grants.some(g => !g.bind || g.expires !== 'cleanup')) return { ...r, supported: false, unsupported: [...(r.unsupported || []), String(text)] };
      return { ...r, effects: r.effects.filter(e => e !== cc).map(e => (grants.includes(e) ? { kind: 'b110-grant-protection-choice', bind: e.bind, colorBind: cc.colorBind } : e)),
        requirements: [...(r.requirements || []).filter(q => !(q.kind === 'color' && q.bind === cc.colorBind)), { kind: 'b110-pick-color', bind: cc.colorBind, label: 'a color for protection' }] };   // the picker gives a colour word ("protection from red")
    }
    // batch 75 review: "N target cards from a single graveyard" (Kaya, Orzhov Usurper +1, Pestilent Cauldron) was a battlefield multi-target that offered nothing:
    // ask which graveyard, then the cards (b101-gy-cards).
    if (r?.supported && (r.requirements || []).some(q => q.kind === 'multi-target' && /^target cards from a single graveyard$/i.test(q.scope || '')))
      return { ...r, requirements: r.requirements.map(q => (q.kind === 'multi-target' && /^target cards from a single graveyard$/i.test(q.scope || '') ? { kind: 'b101-gy-cards', bind: q.bind, max: q.max, min: q.min || 0, label: q.label } : q)) };
    if (OUTER_DEPTH_B57R !== 1 || !r?.supported || !(r.requirements || []).some(q => q.kind === 'target' && /^another target\b/i.test(q.label || '') && !q.excludeBind)) return r;
    // "… from target creature onto another target creature" (Fate Transfer): the second target must differ from the first.
    return { ...r, requirements: r.requirements.map((q, i) => {
      if (q.kind !== 'target' || !/^another target\b/i.test(q.label || '') || q.excludeBind) return q;
      const prev = r.requirements.slice(0, i).reverse().find(x => x.kind === 'target');
      return prev ? { ...q, excludeBind: prev.bind } : q;
    }) };
  } finally { OUTER_DEPTH_B57R--; }
}
function compileEffectTextB57R(text, opts = {}) {
  { const r54 = typeof text === 'string' ? rewriteB154A(text) : text; if (r54 !== text) return compileEffectText(r54, opts); }   // b154A: "{E}{E} ." left by a reminder
  { const r55 = typeof text === 'string' ? rewriteB155A(text) : text; if (r55 !== text) return compileEffectText(r55, opts); }   // b155A: "up to one target A, up to one target B, and …" is one sentence per target
  { const w14B = typeof text === 'string' ? wholeB214B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w14B) return w14B; }   // b214B
  { const w06A = typeof text === 'string' ? wholeB206A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w06A) return w06A; }   // b206A
  { const w05A = typeof text === 'string' ? wholeB205A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w05A) return w05A; }   // b205A
  { const w06B = typeof text === 'string' ? wholeB206B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w06B) return w06B; }   // b206B
  { const w06C = typeof text === 'string' ? wholeB206C(text) : null; if (w06C) return w06C; }   // b206C
  { const w07A = typeof text === 'string' ? wholeB207A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w07A) return w07A; }   // b207A
  { const w09B = typeof text === 'string' ? wholeB209B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w09B) return w09B; }   // b209B
  { const w07B = typeof text === 'string' ? wholeB207B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w07B) return w07B; }   // b207B
  { const w05B = typeof text === 'string' ? wholeB205B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) || wholeThoseB205B(text, opts?.sourceName) : null; if (w05B) return w05B; }   // b205B
  { const w04B = typeof text === 'string' ? wholeB204B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w04B) return w04B; }   // b204B
  { const w03B = typeof text === 'string' ? wholeB203B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w03B) return w03B; }   // b203B
  { const w02C = typeof text === 'string' ? wholeB202C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w02C) return w02C; }   // b202C
  { const w03A = typeof text === 'string' ? wholeB203A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w03A) return w03A; }   // b203A
  { const w03C = typeof text === 'string' ? wholeB203C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w03C) return w03C; }   // b203C
  { const w04A = typeof text === 'string' ? wholeB204A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w04A) return w04A; }   // b204A
  { const w00A = typeof text === 'string' ? wholeB200A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w00A) return w00A; }   // b200A
  { const w00B = typeof text === 'string' ? wholeB200B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w00B) return w00B; }   // b200B
  { const w00C = typeof text === 'string' ? wholeB200C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w00C) return w00C; }   // b200C
  { const w01A = typeof text === 'string' ? wholeB201A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w01A) return w01A; }   // b201A
  { const w99B = typeof text === 'string' ? wholeB199B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w99B) return w99B; }   // b199B
  { const w98A = typeof text === 'string' ? wholeB198A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w98A) return w98A; }   // b198A
  { const w97A = typeof text === 'string' ? wholeB197A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w97A) return w97A; }   // b197A
  { const w97B = typeof text === 'string' ? wholeB197B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w97B) return w97B; }   // b197B
  { const w98B = typeof text === 'string' ? wholeB198B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w98B) return w98B; }   // b198B
  { const w02A = typeof text === 'string' ? wholeB202A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w02A) return w02A; }   // b202A
  { const w99A = typeof text === 'string' ? wholeB199A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w99A) return w99A; }   // b199A
  { const w96B = typeof text === 'string' ? wholeB196B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w96B) return w96B; }   // b196B
  { const w95B = typeof text === 'string' ? wholeB195B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w95B) return w95B; }   // b195B
  { const w94A = typeof text === 'string' ? wholeB194A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w94A) return w94A; }   // b194A
  { const w95A = typeof text === 'string' ? wholeB195A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w95A) return w95A; }   // b195A
  { const w96A = typeof text === 'string' ? wholeB196A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w96A) return w96A; }   // b196A
  { const w95C = typeof text === 'string' ? wholeB195C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w95C) return w95C; }   // b195C
  { const w97C = typeof text === 'string' ? wholeB197C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w97C) return w97C; }   // b197C
  { const w98B = typeof text === 'string' ? wholeB208B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w98B) return w98B; }   // b208B
  { const w96C = typeof text === 'string' ? wholeB196C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w96C) return w96C; }   // b196C
  { const w94C = typeof text === 'string' ? wholeB194C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w94C) return w94C; }   // b194C
  { const w93C = typeof text === 'string' ? wholeB193C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w93C) return w93C; }   // b193C
  { const w54 = typeof text === 'string' ? wholeB154A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w54) return w54; }   // b154A
  { const w54B = typeof text === 'string' ? wholeB154B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w54B) return w54B; }   // b154B
  { const w55B = typeof text === 'string' ? wholeB155B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w55B) return w55B; }   // b155B
  { const w53 = typeof text === 'string' ? wholeB153A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w53) return w53; }   // b153A
  { const w52 = typeof text === 'string' ? wholeB152A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w52) return w52; }   // b152A
  { const w52B = typeof text === 'string' ? wholeB152B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w52B) return w52B; }   // b152B
  { const w53B = typeof text === 'string' ? wholeB153B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w53B) return w53B; }   // b153B
  { const w51 = typeof text === 'string' ? wholeB151A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w51) return w51; }   // b151A
  { const w50 = typeof text === 'string' ? wholeB150A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w50) return w50; }   // b150A
  { const w49 = typeof text === 'string' ? wholeB149A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w49) return w49; }   // b149A
  { const w48 = typeof text === 'string' ? wholeB148A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w48) return w48; }   // b148A
  { const w47 = typeof text === 'string' ? wholeB147B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w47) return w47; }   // b147B
  { const w46 = typeof text === 'string' ? wholeB146B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w46) return w46; }   // b146B
  { const w45 = typeof text === 'string' ? wholeB145C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w45) return w45; }   // b145C
  { const w50C = typeof text === 'string' ? wholeB150C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w50C) return w50C; }   // b150C
  { const w53C = typeof text === 'string' ? wholeB153C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w53C) return w53C; }   // b153C
  { const w54C = typeof text === 'string' ? wholeB154C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w54C) return w54C; }   // b154C
  { const w81A = typeof text === 'string' ? wholeB181A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w81A) return w81A; }   // b181A
  { const w55A = typeof text === 'string' ? wholeB155A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w55A) return w55A; }   // b155A
  { const w56C = typeof text === 'string' ? wholeB156C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w56C) return w56C; }   // b156C
  { const w57C = typeof text === 'string' ? wholeB157C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w57C) return w57C; }   // b157C
  { const w60A = typeof text === 'string' ? wholeB160A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w60A) return w60A; }   // b160A
  { const w59A = typeof text === 'string' ? wholeB159A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w59A) return w59A; }   // b159A
  { const w59B = typeof text === 'string' ? wholeB159B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w59B) return w59B; }   // b159B
  { const w58C = typeof text === 'string' ? wholeB158C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w58C) return w58C; }   // b158C
  { const w59C = typeof text === 'string' ? wholeB159C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w59C) return w59C; }   // b159C
  { const w60B = typeof text === 'string' ? wholeB160B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w60B) return w60B; }   // b160B
  { const w61A = typeof text === 'string' ? wholeB161A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w61A) return w61A; }   // b161A
  { const w60C = typeof text === 'string' ? wholeB160C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w60C) return w60C; }   // b160C
  { const w61B = typeof text === 'string' ? wholeB161B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w61B) return w61B; }   // b161B
  { const w61C = typeof text === 'string' ? wholeB161C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w61C) return w61C; }   // b161C
  { const w62A = typeof text === 'string' ? wholeB162A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w62A) return w62A; }   // b162A
  { const w62B = typeof text === 'string' ? wholeB162B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w62B) return w62B; }   // b162B
  { const w63B = typeof text === 'string' ? wholeB163B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w63B) return w63B; }   // b163B
  { const w62C = typeof text === 'string' ? wholeB162C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w62C) return w62C; }   // b162C
  { const w63A = typeof text === 'string' ? wholeB163A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w63A) return w63A; }   // b163A
  { const w64A = typeof text === 'string' ? wholeB164A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w64A) return w64A; }   // b164A
  { const w65A = typeof text === 'string' ? wholeB165A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w65A) return w65A; }   // b165A
  { const w63C = typeof text === 'string' ? wholeB163C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w63C) return w63C; }   // b163C
  { const w64B = typeof text === 'string' ? wholeB164B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w64B) return w64B; }   // b164B
  { const w67A = typeof text === 'string' ? wholeB167A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w67A) return w67A; }   // b167A
  { const w66B = typeof text === 'string' ? wholeB166B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w66B) return w66B; }   // b166B
  { const w65B = typeof text === 'string' ? wholeB165B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w65B) return w65B; }   // b165B
  { const w64C = typeof text === 'string' ? wholeB164C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w64C) return w64C; }   // b164C
  { const w67B = typeof text === 'string' ? wholeB167B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w67B) return w67B; }   // b167B
  { const w66C = typeof text === 'string' ? wholeB166C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w66C) return w66C; }   // b166C
  { const w69A = typeof text === 'string' ? wholeB169A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w69A) return w69A; }   // b169A
  { const w68A = typeof text === 'string' ? wholeB168A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w68A) return w68A; }   // b168A
  { const w68B = typeof text === 'string' ? wholeB168B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w68B) return w68B; }   // b168B
  { const w69B = typeof text === 'string' ? wholeB169B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w69B) return w69B; }   // b169B
  { const w67C = typeof text === 'string' ? wholeB167C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w67C) return w67C; }   // b167C
  { const w68C = typeof text === 'string' ? wholeB168C(text, (t, o) => compileEffectText(t, o)) : null; if (w68C) return w68C; }   // b168C
  { const w70B = typeof text === 'string' ? wholeB170B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w70B) return w70B; }   // b170B
  { const w69C = typeof text === 'string' ? wholeB169C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w69C) return w69C; }   // b169C
  { const w70C = typeof text === 'string' ? wholeB170C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w70C) return w70C; }   // b170C
  { const w71C = typeof text === 'string' ? wholeB171C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w71C) return w71C; }   // b171C
  { const w72B = typeof text === 'string' ? wholeB172B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w72B) return w72B; }   // b172B
  { const w73C = typeof text === 'string' ? wholeB173C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w73C) return w73C; }   // b173C
  { const w74C = typeof text === 'string' ? wholeB174C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w74C) return w74C; }   // b174C
  { const w75C = typeof text === 'string' ? wholeB175C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w75C) return w75C; }   // b175C
  { const w76C = typeof text === 'string' ? wholeB176C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w76C) return w76C; }   // b176C
  { const w79C = typeof text === 'string' ? wholeB179C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w79C) return w79C; }   // b179C
  { const w78B = typeof text === 'string' ? wholeB178B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w78B) return w78B; }   // b178B
  { const w01B = typeof text === 'string' ? wholeB201B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w01B) return w01B; }   // b201B
  { const w02B = typeof text === 'string' ? wholeB202B(text, opts?.sourceName) : null; if (w02B) return w02B; }   // b202B
  { const w79B = typeof text === 'string' ? wholeB179B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w79B) return w79B; }   // b179B
  { const w77C = typeof text === 'string' ? wholeB177C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w77C) return w77C; }   // b177C
  { const w72C = typeof text === 'string' ? wholeB172C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w72C) return w72C; }   // b172C
  { const w71B = typeof text === 'string' ? wholeB171B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w71B) return w71B; }   // b171B
  { const w70A = typeof text === 'string' ? wholeB170A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w70A) return w70A; }   // b170A
  { const w71A = typeof text === 'string' ? wholeB171A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w71A) return w71A; }   // b171A
  { const w77A = typeof text === 'string' ? wholeB177A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w77A) return w77A; }   // b177A
  { const w78C = typeof text === 'string' ? wholeB178C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w78C) return w78C; }   // b178C
  { const w74B = typeof text === 'string' ? wholeB174B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w74B) return w74B; }   // b174B
  { const w73B = typeof text === 'string' ? wholeB173B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w73B) return w73B; }   // b173B
  { const w72A = typeof text === 'string' ? wholeB172A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w72A) return w72A; }   // b172A
  { const w73A = typeof text === 'string' ? wholeB173A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w73A) return w73A; }   // b173A
  { const w75A = typeof text === 'string' ? wholeB175A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w75A) return w75A; }   // b175A
  { const w74A = typeof text === 'string' ? wholeB174A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w74A) return w74A; }   // b174A
  { const w76B = typeof text === 'string' ? wholeB176B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w76B) return w76B; }   // b176B
  { const w77B = typeof text === 'string' ? wholeB177B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w77B) return w77B; }   // b177B
  { const w78A = typeof text === 'string' ? wholeB178A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w78A) return w78A; }   // b178A
  { const w81B = typeof text === 'string' ? wholeB181B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w81B) return w81B; }   // b181B
  { const w87A = typeof text === 'string' ? wholeB187A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w87A) return w87A; }   // b187A
  { const w91A = typeof text === 'string' ? wholeB191A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w91A) return w91A; }   // b191A
  { const w90A = typeof text === 'string' ? wholeB190A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w90A) return w90A; }   // b190A
  { const w12B = typeof text === 'string' ? wholeB212B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w12B) return w12B; }   // b212B
  { const w13B = typeof text === 'string' ? wholeB213B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w13B) return w13B; }   // b213B
  { const w88A = typeof text === 'string' ? wholeB188A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w88A) return w88A; }   // b188A
  { const w86C = typeof text === 'string' ? wholeB186C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w86C) return w86C; }   // b186C
  { const w85C = typeof text === 'string' ? wholeB185C(text, (t, o) => compileEffectText(t, o)) : null; if (w85C) return w85C; }   // b185C
  { const w84C = typeof text === 'string' ? wholeB184C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w84C) return w84C; }   // b184C
  { const w83B = typeof text === 'string' ? wholeB183B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w83B) return w83B; }   // b183B
  { const w84B = typeof text === 'string' ? wholeB184B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w84B) return w84B; }   // b184B
  { const w85B = typeof text === 'string' ? wholeB185B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w85B) return w85B; }   // b185B
  { const w82B = typeof text === 'string' ? wholeB182B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w82B) return w82B; }   // b182B
  { const w80A = typeof text === 'string' ? wholeB180A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w80A) return w80A; }   // b180A
  { const w80B = typeof text === 'string' ? wholeB180B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w80B) return w80B; }   // b180B
  { const w79A = typeof text === 'string' ? wholeB179A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w79A) return w79A; }   // b179A
  { const w75B = typeof text === 'string' ? wholeB175B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w75B) return w75B; }   // b175B
  { const w76A = typeof text === 'string' ? wholeB176A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w76A) return w76A; }   // b176A
  { const w66A = typeof text === 'string' ? wholeB166A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w66A) return w66A; }   // b166A
  { const w82C = typeof text === 'string' ? wholeB182C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w82C) return w82C; }   // b182C
  { const w80C = typeof text === 'string' ? wholeB180C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w80C) return w80C; }   // b180C
  { const w87B = typeof text === 'string' ? wholeB187B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w87B) return w87B; }   // b187B
  { const w86B = typeof text === 'string' ? wholeB186B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w86B) return w86B; }   // b186B
  { const w81C = typeof text === 'string' ? wholeB181C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w81C) return w81C; }   // b181C
  { const w83A = typeof text === 'string' ? wholeB183A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w83A) return w83A; }   // b183A
  { const w82A = typeof text === 'string' ? wholeB182A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w82A) return w82A; }   // b182A
  { const w83C = typeof text === 'string' ? wholeB183C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w83C) return w83C; }   // b183C
  { const w84A = typeof text === 'string' ? wholeB184A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w84A) return w84A; }   // b184A
  { const w85A = typeof text === 'string' ? wholeB185A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w85A) return w85A; }   // b185A
  { const w86A = typeof text === 'string' ? wholeB186A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w86A) return w86A; }   // b186A
  { const w87C = typeof text === 'string' ? wholeB187C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w87C) return w87C; }   // b187C
  { const w88B = typeof text === 'string' ? wholeB188B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w88B) return w88B; }   // b188B
  { const w89B = typeof text === 'string' ? wholeB189B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w89B) return w89B; }   // b189B
  { const w88C = typeof text === 'string' ? wholeB188C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w88C) return w88C; }   // b188C
  { const w89A = typeof text === 'string' ? wholeB189A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w89A) return w89A; }   // b189A
  { const w90B = typeof text === 'string' ? wholeB190B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w90B) return w90B; }   // b190B
  { const w89C = typeof text === 'string' ? wholeB189C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w89C) return w89C; }   // b189C
  { const w99C = typeof text === 'string' ? wholeB199C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w99C) return w99C; }   // b199C
  { const w97C = typeof text === 'string' ? wholeB207C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w97C) return w97C; }   // b207C
  { const w10A = typeof text === 'string' ? wholeB210A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w10A) return w10A; }   // b210A
  { const w09C = typeof text === 'string' ? wholeB209C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w09C) return w09C; }   // b209C
  { const w12C = typeof text === 'string' ? wholeB212C(text, t => compileEffectText(t, opts)) : null; if (w12C) return w12C; }   // b212C
  { const w13C = typeof text === 'string' ? wholeB213C(text, t => compileEffectText(t, opts)) : null; if (w13C) return w13C; }   // b213C
  { const w14C = typeof text === 'string' ? wholeB214C(text, t => compileEffectText(t, opts)) : null; if (w14C) return w14C; }   // b214C
  { const w16B = typeof text === 'string' ? wholeB216B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w16B) return w16B; }   // b216B
  { const w15C = typeof text === 'string' ? wholeB215C(text, t => compileEffectText(t, opts), opts?.sourceName) : null; if (w15C) return w15C; }   // b215C
  { const w16C = typeof text === 'string' ? wholeB216C(text, t => compileEffectText(t, opts), opts?.sourceName) : null; if (w16C) return w16C; }   // b216C
  { const w17A = typeof text === 'string' ? wholeB217A(text, t => compileEffectText(t, opts), opts?.sourceName) : null; if (w17A) return w17A; }   // b217A
  { const w17B = typeof text === 'string' ? wholeB217B(text, t => compileEffectText(t, opts), opts?.sourceName) : null; if (w17B) return w17B; }   // b217B
  { const w17C = typeof text === 'string' ? wholeB217C(text, t => compileEffectText(t, opts), opts?.sourceName) : null; if (w17C) return w17C; }   // b217C
  { const w11C = typeof text === 'string' ? wholeB211C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w11C) return w11C; }   // b211C
  { const w10B = typeof text === 'string' ? wholeB210B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w10B) return w10B; }   // b210B
  { const w11B = typeof text === 'string' ? wholeB211B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w11B) return w11B; }   // b211B
  { const w08A = typeof text === 'string' ? wholeB208A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w08A) return w08A; }   // b208A
  { const w09A = typeof text === 'string' ? wholeB209A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w09A) return w09A; }   // b209A
  { const w90C = typeof text === 'string' ? wholeB190C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w90C) return w90C; }   // b190C
  { const w91B = typeof text === 'string' ? wholeB191B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w91B) return w91B; }   // b191B
  { const w92C = typeof text === 'string' ? wholeB192C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w92C) return w92C; }   // b192C
  { const w91C = typeof text === 'string' ? wholeB191C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w91C) return w91C; }   // b191C
  { const w92A = typeof text === 'string' ? wholeB192A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w92A) return w92A; }   // b192A
  { const w92B = typeof text === 'string' ? wholeB192B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w92B) return w92B; }   // b192B
  { const w13A = typeof text === 'string' ? wholeB213A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w13A) return w13A; }   // b213A
  { const w15B = typeof text === 'string' ? wholeB215B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w15B) return w15B; }   // b215B
  { const w14A = typeof text === 'string' ? wholeB214A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w14A) return w14A; }   // b214A
  { const w15A = typeof text === 'string' ? wholeB215A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w15A) return w15A; }   // b215A
  { const w93A = typeof text === 'string' ? wholeB193A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w93A) return w93A; }   // b193A
  { const w93B = typeof text === 'string' ? wholeB193B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w93B) return w93B; }   // b193B
  { const w94B = typeof text === 'string' ? wholeB194B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w94B) return w94B; }   // b194B
  { const w65C = typeof text === 'string' ? wholeB165C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w65C) return w65C; }   // b165C
  { const w55C = typeof text === 'string' ? wholeB155C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w55C) return w55C; }   // b155C
  { const w56A = typeof text === 'string' ? wholeB156A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w56A) return w56A; }   // b156A
  { const w56B = typeof text === 'string' ? wholeB156B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w56B) return w56B; }   // b156B
  { const w58A = typeof text === 'string' ? wholeB158A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w58A) return w58A; }   // b158A
  { const w57A = typeof text === 'string' ? wholeB157A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w57A) return w57A; }   // b157A
  { const w57B = typeof text === 'string' ? wholeB157B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w57B) return w57B; }   // b157B
  { const w58B = typeof text === 'string' ? wholeB158B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w58B) return w58B; }   // b158B
  { const w52C = typeof text === 'string' ? wholeB152C(text) : null; if (w52C) return w52C; }   // b152C
  { const w51C = typeof text === 'string' ? wholeB151C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w51C) return w51C; }   // b151C
  { const w49C = typeof text === 'string' ? wholeB149C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w49C) return w49C; }   // b149C
  { const w48B = typeof text === 'string' ? wholeB148B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w48B) return w48B; }   // b148B
  { const w47 = typeof text === 'string' ? wholeB147C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w47) return w47; }   // b147C
  { const w46 = typeof text === 'string' ? wholeB146C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w46) return w46; }   // b146C
  { const w44 = typeof text === 'string' ? wholeB144A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w44) return w44; }   // b144A
  { const w43 = typeof text === 'string' ? wholeB143A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w43) return w43; }   // b143A
  { const w48 = typeof text === 'string' ? wholeB148C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w48) return w48; }   // b148C
  { const w51B = typeof text === 'string' ? wholeB151B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w51B) return w51B; }   // b151B
  { const w50B = typeof text === 'string' ? wholeB150B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w50B) return w50B; }   // b150B
  { const w49B = typeof text === 'string' ? wholeB149B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w49B) return w49B; }   // b149B
  { const w45 = typeof text === 'string' ? wholeB145B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w45) return w45; }   // b145B
  { const w44 = typeof text === 'string' ? wholeB144B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w44) return w44; }   // b144B
  { const w43 = typeof text === 'string' ? wholeB143B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w43) return w43; }   // b143B
  { const w44 = typeof text === 'string' ? wholeB144C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w44) return w44; }   // b144C
  { const w43 = typeof text === 'string' ? wholeB143C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w43) return w43; }   // b143C
  { const w42 = typeof text === 'string' ? wholeB142B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w42) return w42; }   // b142B
  { const w41 = typeof text === 'string' ? wholeB141B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w41) return w41; }   // b141B
  { const w40 = typeof text === 'string' ? wholeB140B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w40) return w40; }   // b140B
  { const w39 = typeof text === 'string' ? wholeB139B(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w39) return w39; }   // b139B
  { const r38 = typeof text === 'string' ? rewriteB138B(text) : text; if (r38 !== text) return compileEffectText(r38, opts); }   // b138B
  { const w38 = typeof text === 'string' ? wholeB138B(text, (t, o) => compileEffectText(t, o), opts) : null; if (w38) return w38; }   // b138B
  { const r37 = typeof text === 'string' ? rewriteB137B(text) : text; if (r37 !== text) return compileEffectText(r37, opts); }   // b137B
  { const w37 = typeof text === 'string' ? wholeB137B(text, (t, o) => compileEffectText(t, o), opts) : null; if (w37) return w37; }   // b137B
  { const r36 = typeof text === 'string' ? rewriteB136B(text) : text; if (r36 !== text) return compileEffectText(r36, opts); }   // b136B
  { const w37 = typeof text === 'string' ? wholeB137C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w37) return w37; }   // b137C
  { const w40 = typeof text === 'string' ? wholeB140C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w40) return w40; }   // b140C
  { const w39 = typeof text === 'string' ? wholeB139C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w39) return w39; }   // b139C
  { const w38 = typeof text === 'string' ? wholeB138C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w38) return w38; }   // b137C
  { const w36 = typeof text === 'string' ? wholeB136B(text, (t, o) => compileEffectText(t, o), opts) : null; if (w36) return w36; }   // b136B
  { const w35 = typeof text === 'string' ? wholeB135B(text, (t, o) => compileEffectText(t, o), opts) : null; if (w35) return w35; }   // b135B
  { const w34 = typeof text === 'string' ? wholeB134B(text, (t, o) => compileEffectText(t, o), opts) : null; if (w34) return w34; }   // b134B
  { const r35 = typeof text === 'string' ? rewriteB135C(text) : text; if (r35 !== text) return compileEffectText(r35, opts); }   // b135C
  { const w36 = typeof text === 'string' ? wholeB136C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w36) return w36; }   // b136C
  { const w35 = typeof text === 'string' ? wholeB135C(text, (t, o) => compileEffectText(t, o), opts) : null; if (w35) return w35; }   // b135C
  { const r34 = typeof text === 'string' ? rewriteB134C(text) : text; if (r34 !== text) return compileEffectText(r34, opts); const w34 = typeof text === 'string' ? wholeB134C(text, (t, o) => compileEffectText(t, o)) : null; if (w34) return w34; }   // b134C
  { const r42 = typeof text === 'string' ? rewriteB142A(text) : text; if (r42 !== text) return compileEffectText(r42, opts); const w42 = typeof text === 'string' ? wholeB142A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w42) return w42; }   // b142A
  { const w41 = typeof text === 'string' ? wholeB141A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w41) return w41; }   // b141A
  { const w40 = typeof text === 'string' ? wholeB140A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w40) return w40; }   // b140A
  { const w42 = typeof text === 'string' ? wholeB142C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w42) return w42; }   // b142C
  { const w41 = typeof text === 'string' ? wholeB141C(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w41) return w41; }   // b141C
  { const w39 = typeof text === 'string' ? wholeB139A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w39) return w39; }   // b139A
  { const w38 = typeof text === 'string' ? wholeB138A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w38) return w38; }   // b138A
  { const w37 = typeof text === 'string' ? wholeB137A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w37) return w37; }   // b137A
  { const w36 = typeof text === 'string' ? wholeB136A(text, (t, o) => compileEffectText(t, o), opts?.sourceName) : null; if (w36) return w36; }   // b136A
  { const w35 = typeof text === 'string' ? wholeB135A(text, (t, o) => compileEffectText(t, o)) : null; if (w35) return w35; }   // b135A
  { const w34 = typeof text === 'string' ? wholeB134A(text, (t, o) => compileEffectText(t, o)) : null; if (w34) return w34; }   // b134A
  { const w33 = typeof text === 'string' ? wholeB133C(text, (t, o) => compileEffectText(t, o)) : null; if (w33) return w33; }   // b133C
  { const r32 = typeof text === 'string' ? rewriteB132C(text) : text; if (r32 !== text) return compileEffectText(r32, opts); const w32 = typeof text === 'string' ? wholeB132C(text, (t, o) => compileEffectText(t, o)) : null; if (w32) return w32; }   // b132C
  { const r31 = typeof text === 'string' ? rewriteB131C(text) : text; if (r31 !== text) return compileEffectText(r31, opts); const w31 = typeof text === 'string' ? wholeB131C(text, (t, o) => compileEffectText(t, o)) : null; if (w31) return w31;
    // batch 22 review: "Draw cards equal to the number of cards in your hand plus one" (Sea Gate Restoration): the count plus one.
    if (typeof text === 'string' && !opts.noPlusOneB132 && /\bequal to the number of [^.]+? plus one\b/i.test(text)) {
      const base = compileEffectText(text.replace(/(\bequal to the number of [^.]+?) plus one\b/i, '$1'), { ...opts, noPlusOneB132: true });
      const i = (base.effects || []).findIndex(e => e.amount && typeof e.amount === 'object' && /^(?:count|b101-n)$/.test(String(e.amount.kind || '')));
      if (base.supported && i >= 0) return { ...base, effects: base.effects.map((e, k) => k === i ? { ...e, amount: { kind: 'b101-math', op: 'plus', a: e.amount, b: 1 } } : e) };
      return compileEffectText(text, { ...opts, noPlusOneB132: true });
    }
    // batch 21 review: "Exile target player's graveyard" (Bojuka Bog, Tormod's Crypt, Rakdos Charm …) was read as a permanent target and
    // failed as it resolved; it is the chosen player's whole graveyard.
    if (typeof text === 'string' && !opts.noGyRewriteB131 && /\bexile target player'?s graveyard\b/i.test(text)) {
      const plain = compileEffectText(text, { ...opts, noGyRewriteB131: true });
      if (!(plain.requirements || []).some(r => r.kind === 'target' && /\bplayer'?s graveyard\b/i.test(String(r.scope || '')))) return plain;
      return compileEffectText(text.replace(/\b(exile) target player'?s graveyard\b/gi, "$1 all cards from target player's graveyard"), { ...opts, noGyRewriteB131: true });
    } }   // b131C: "…, then create an X/X token", "For each … exiled this way, create"
  { const rw = rewriteB130A(text); if (rw) return compileEffectText(rw, opts); }   // b130A: "If it's the second time"
  { const w = wholeB129B(text); if (w) return w; const rw = rewriteB129B(text); if (rw) return compileEffectText(rw, opts); }   // b129B
  { const w = wholeB127C(text); if (w) return w; }   // b127C: Heart of Bogardan (the generic "where X is" split reads its sum the wrong way round)
  text = stripCycleTriggersB121B(text);   // b121B: "When you cycle this card, …" is read as its own trigger
  text = stripCastLineB194A(text);   // b194A: Temporal Extortion's cast trigger
  text = stripCastLineB195B(text);   // b195B: Show of Confidence's cast trigger
  if (String(text).includes('¦')) return compileDieTableB118C(String(text), (t, o) => compileEffectText(t, { ...opts, ...o }));   // b118C: die-roll result table
  const key = `${opts.sourceName || 'Effect'}\u0000${opts.allowGuidedFallback ? 1 : 0}\u0000${COMPILE_DEPTH > 0 ? 'n' : 't'}${NO_PERMIT_B114 ? 'p' : ''}${guardOnB124B() ? 'g' : ''}\u0000${text}`;
  let hit = COMPILE_CACHE.get(key);
  if (!hit) {
    hit = compileEffectTextUncached(text, opts);
    // "… for each creature exiled this way": counted only from what an earlier instruction of this same text moved (a cost
    // that exiles or sacrifices, a graveyard exile with a kicker alternative … are not counted: left to the player).
    if (COMPILE_DEPTH === 0 && hit.supported && JSON.stringify(hit.effects).includes('b101-this-way')) {
      const first = hit.effects.findIndex(e => JSON.stringify(e).includes('b101-this-way'));
      const moved = hit.effects.slice(0, first).some(e => e.kind === 'zone-each' || ((e.kind === 'exile-many' || e.kind === 'destroy-many') && !hit.requirements.some(q => q.bind === e.bind && /graveyard/i.test(q.scope || ''))));
      const own = hit.effects.slice(0, first).some(e => e.kind === 'b101-exile-graveyard');   // Waste Management: its own exile, kicked or not
      if (!own && (!moved || /\bkicked\b/i.test(text))) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // Batch 1 (Phase 14): a count "… milled / discarded / sacrificed this way" needs an earlier instruction of this text that does it
    // (a cost paid before the effect leaves no event to count).
    if (COMPILE_DEPTH === 0 && hit.supported && JSON.stringify(hit.effects).includes('"b114-log"')) {
      const ok = hit.effects.every((e, i) => { const js = JSON.stringify(e); if (!js.includes('"b114-log"')) return true; const verbs = [...js.matchAll(/"kind":"b114-log","verb":"([a-z]+)"/g)].map(x => x[1]); return verbs.every(v => hit.effects.slice(0, i).some(x => VERB_EFFECTS_B114[v]?.test(x.kind))); });
      if (!ok) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // Phase 14 batch 2: "put the rest on the bottom" only after this text's own "exiles cards … until"; a permission needs an exile before it.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'b114-rest-bottom')) {
      const at = hit.effects.findIndex(e => e.kind === 'b114-rest-bottom');
      if (!hit.effects.slice(0, at).some(e => e.kind === 'b114-exile-until')) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // Batch 2 review: an opponent's top cards exiled with no permission after it (Maralen: its own static decides what may be cast);
    // a permission with a condition checked when playing ("you may play it if you control a Kavu"); two targets in one exile
    // sentence read as one (The Spot).
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects.some((e, i) => e.kind === 'impulse' && e.noPermission && e.libPlayer && !hit.effects.slice(i + 1).some(x => x.kind === 'b114-permit'))
      || (hit.effects.some(e => e.kind === 'b114-permit') && /you may (?:play|cast) [^.]*\bif you control\b/i.test(String(text)))
      || (/\bexile (?:up to one )?target [^.]*? and (?:up to one )?target /i.test(String(text)) && hit.requirements.filter(q => /target/.test(q.kind)).length < 2)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.kind === 'b118A-exile-top-each' && !hit.effects.slice(k + 1).some(x => x.kind === 'b114-permit'))) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };   // b118A: another player's top card exiled with no permission after it stays by hand
    // batch 10 review: "put a +1/+1 counter on up to one other target creature and two charge counters on up to one target Spacecraft"
    // (Jean-Luc Picard) read one target and dropped the rest; "it and Zombies you control gain deathtouch" (Wand of Orcus) read "It" as a
    // creature type. Both stay by hand. "sacrifice another artifact. If you can't, …" (Rust Elemental): the sacrifice must report
    // whether it happened.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements.some(q => /\band (?:a|an|one|two|three|four|five|\d+) [^ ]+ counters? on\b/i.test(String(q.scope || ''))) || hit.effects.some(e => /\banysub:(?:It|Them|They)\b/.test(String(e.filter || '')))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'sacrifice-many' && hit.requirements.some(q => q.bind === e.bind && q.notSource)))
      hit = { ...hit, effects: hit.effects.map(e => (e.kind === 'sacrifice-many' && hit.requirements.some(q => q.bind === e.bind && q.notSource) ? { ...e, notSource: true } : e)) };
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.kind === 'condition' && e.test === 'b120B-notdone' && hit.effects[k - 1]?.kind === 'sacrifice-many'))
      hit = { ...hit, effects: hit.effects.map((e, k) => (e.kind === 'sacrifice-many' && hit.effects[k + 1]?.kind === 'condition' && hit.effects[k + 1].test === 'b120B-notdone' ? { ...e, requireDone: true } : e)) };
    // batch 11 review: "Choose target attacking or blocking creature whose controller controls an Island. This creature deals 2 damage to
    // that creature at end of combat." (Dwarven Sea Clan): the choice read as an empty note and "that creature" named nothing, so it
    // stays by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'note' && !String(e.text || '').trim()) && hit.effects.some(e => e.kind === 'delay' && (e.effects || []).some(x => x.bind === 'thatCard')))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 12 review: "Green creatures you control get +1/+1 …" (Baru, Fist of Krosa) read the colour as a creature type (anysub:Green, which
    // matched nothing). A colour word becomes a colour filter; colorless / multicolored stay by hand. "Phantasmal Sphere": "unless you pay
    // {1} for each +1/+1 counter" paid {1} once and put X counters; a target "with mana value X" (Stolen by the Fae) was not checked (batch 15: requirements.js now checks it against bindings.X).
    { const COLW = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
      if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => /\banysub:(?:White|Blue|Black|Red|Green)\b/i.test(String(e.filter || ''))))
        hit = { ...hit, effects: hit.effects.map(e => (/\banysub:(?:White|Blue|Black|Red|Green)\b/i.test(String(e.filter || '')) ? { ...e, filter: String(e.filter).replace(/\banysub:(White|Blue|Black|Red|Green)\b/ig, (_, w) => `color:${COLW[w.toLowerCase()]}`) } : e)) };
      if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects.some(e => /\banysub:(?:Colorless|Multicolored|Monocolored)\b/i.test(String(e.filter || '')))
        || (/\bunless (?:you|they|that player|its controller) pays? (?:\{[^}]+\})+ for each\b/i.test(String(text)) && hit.effects.some(e => (e.kind === 'may-pay' || e.kind === 'unless-pays') && !e.b148ChandCost))))   // b148C: {1} per card in hand is paid once in full (ops.js)
        hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] }; }
    // batch 13 review: "Return all artifact and enchantment cards from all graveyards to the battlefield" (Open the Vaults): Auras came back
    // attached to nothing. A mass return to the battlefield that can include Auras stays by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'graveyard-zone-each' && e.to === 'battlefield' && /\benchantment|\bpermanent|^(?:b120B:)?card$/i.test(String(e.filter || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 23 review: "Tap target creature, then put three stun counters on it" / "Gain control of target creature … Put a +1/+1 counter on
    // it" (Stall Out, Rapier Wit, Mark of Mutiny, Divine Smite, Silver Bolt, Gore Vassal): "it" after the only target was read as the event
    // card, which in a spell or ability is the source. When "it" / "that creature" first appears after the target, it is that target; with
    // two or more targets that can't be told apart, so the text stays by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /"(?:bind|sourceBind|targetBind|single)":"eventCard"/.test(JSON.stringify(hit.effects))) {
      const tx = String(text), ti = tx.search(/\btarget\b/i), ii = tx.search(/\b(?:it|its|that creature|that permanent)\b/i);
      const permT = (hit.requirements || []).filter(r => r.kind === 'target' && !/\b(?:player|opponent)\b/i.test(String(r.scope || '')) || (r.kind === 'target' && /\bor planeswalker\b|\bany target\b/i.test(String(r.scope || ''))));
      if (ti >= 0 && ii > ti && !/\b(?:block|blocks|blocked by|attacks|attacking) it\b/i.test(tx)) {
        if (permT.length === 1) { const b = permT[0].bind, re = o => (o && typeof o === 'object' ? (o.kind === 'b128C-watch' && o.atWho ? o : /* b158C: inside "that creature attacks …" watchers eventCard is the attacker */ Array.isArray(o) ? o.map(re) : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, (['bind', 'sourceBind', 'targetBind', 'single'].includes(k) && v === 'eventCard') ? b : re(v)]))) : o);
          hit = { ...hit, effects: re(hit.effects) }; }
        else if (permT.length > 1) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
      }
    }
    // batch 23 review: "put a bloodstain counter on this enchantment. Then sacrifice it if it has five or more … When you do, return …"
    // (Blood Spatter Analysis) sacrificed the creature that died and returned a card every time: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bsacrifice it if it has\b/i.test(String(text)) && hit.effects.some(e => e.kind === 'sacrifice' && e.bind === 'eventCard'))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 23 review: a granted "keyword" that is really another instruction ("becomes a Pirate in addition to its other types", "loses
    // trample", "becomes blue", "all activated abilities of …", "landwalk of each of the land types …"): by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'grant-keyword' && /\b(?:becomes?|loses?|in addition|activated abilities|land types)\b/i.test(String(e.keyword || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 23 review: "Each equipped creature and Equipment you control gains deathtouch" (Hemlock Vial) left the Equipment out: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\beach equipped creature and equipment\b/i.test(String(text)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 25 review: "defending player loses half their life, rounded up" (Alpharael) kept the half-life count on an unbound player (so it
    // used YOUR life): the count follows the player who loses it.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects || []).some(e => e.kind === 'life' && e.amount?.kind === 'half-life' && e.forPlayerBind && e.amount.playerBind !== e.forPlayerBind && !(hit.requirements || []).some(r => r.bind === e.amount.playerBind)))
      hit = { ...hit, effects: hit.effects.map(e => e.kind === 'life' && e.amount?.kind === 'half-life' && e.forPlayerBind && !(hit.requirements || []).some(r => r.bind === e.amount.playerBind) ? { ...e, amount: { ...e.amount, playerBind: e.forPlayerBind } } : e) };
    // batch 26 review: "you gain 2 life for each other creature you control" (Goldnight Redeemer), "it gets +1/+1 … for each other Goblin you
    // control" (Muxus, Eagle of the Great Shelf, Sigil of Valor) counted the subject itself. The count now leaves out the pumped creature
    // (or the source); any other shape with a plain count stays by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bfor each other\b/i.test(String(text).replace(/"[^"]*"/g, ''))) {
      const fx = JSON.parse(JSON.stringify(hit.effects || []));
      const plain = a => a && typeof a === 'object' && (a.kind === 'count' && !a.other && !a.minus && !a.exceptBind ? a : a.kind === 'times' ? plain(a.of) : null);
      let bad = false;
      fx.forEach((e, i) => { const c = plain(e.amount); if (!c) return;
        const sub = e.kind === 'set-x' ? fx.slice(i + 1).find(x => x.kind === 'pump' && x.bind)?.bind : (['life', 'draw'].includes(e.kind) ? 'sourceId' : null);
        if (sub) c.exceptBind = sub; else bad = true; });
      hit = bad ? { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] } : { ...hit, effects: fx };
    }
    // batch 26 review: "Create a 1/1 green Snake creature token, a 2/2 green Wolf creature token, and a 3/3 green Elephant creature token"
    // (Bestial Menace, Somberwald Beastmaster) made ONE token with the other tokens in its type line: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects || []).some(e => e.kind === 'create-token' && /\btoken\b|\d+\/\d+/i.test(String(e.typeLine || '').replace(/^(?:Legendary |Snow )*Token\b/, ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 28 review: a condition swallowed into a target's scope ("Destroy target artifact or enchantment if its mana value is less than or
    // equal to the number of cards in your hand", Rending Vines, Wretched Banquet, Winnow): the target filter ignored it, so any target was
    // destroyed. By hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => /^(?:target|multi-target)$/.test(String(r.kind)) && /\bif\b/i.test(String(r.scope || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 27 review: any other path that dropped a copy's ", except …" rider, "Remove all … counters …, and it deals that much damage" with no
    // counters removed (and eventAmount for "that much"), and "up to one target player" asked as a required player: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (
      (/\bcopy of [^.]*, except\b/i.test(String(text)) && (hit.effects || []).some(e => e.kind === 'copy-token' && !e.except))
      || (/\bremove all [^.]*counters[^.]*that much damage/i.test(String(text)) && JSON.stringify(hit.effects || []).includes('"eventAmount"'))
      || (/\bup to one target player\b/i.test(String(text)) && (hit.requirements || []).some(r => r.kind === 'player' && !r.optional))
      || (hit.effects || []).some(e => /^grant-keyword/.test(String(e.kind)) && / until /i.test(String(e.keyword || '')))))   // "gain lifelink until your next turn" ended at end of turn
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 31 review: "deals 2 damage to target creature and each other creature that shares a color with it" (Radiance: Cleansing Beam,
    // Brightflame, Wojek Embermage) hit only the target; "Put a +1/+1 counter on target creature, then double the number of +1/+1 counters
    // on it. You gain life equal to the number of +1/+1 counters on that creature" (Study the Classics) counted the spell's own counters. By hand.
    if (COMPILE_DEPTH === 0 && hit.supported && ((hit.requirements || []).some(r => /\band each other\b/i.test(String(r.scope || '')))
      || (/\btarget\b/i.test(String(text)) && /\bcounters on (?:it|that creature)\b/i.test(String(text)) && !/\b(?:this|that) (?:creature|permanent) (?:you control )?(?:deals|gets|has)\b/i.test(String(text)) && !/\bdeals? damage equal to the number of [^.]*counters on it\b/i.test(String(text))
        && JSON.stringify(hit.effects || []).includes('"kind":"b101-source-counters"') && /"it":true|"that":true/.test(JSON.stringify(hit.effects || [])) && (hit.requirements || []).some(r => r.kind === 'target'))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 40 review: "Create a token that's a copy of target creature … It gains haste until end of turn" gave haste to the TARGET, not
    // the new token (the copy-token bind was reused for "it"): "it" right after a copy-token is the token just made.
    // batch 42 review: also "a copy of it / that creature" (copy-of), and a delayed "sacrifice it [unless you pay …]" after the copy, which
    // sacrificed the ability's SOURCE (bind sourceId) instead of the token just made.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bcopy of [^.]*\.\s+it gains\b/i.test(String(text))) {
      const fx = hit.effects || [];
      const ci = fx.findIndex(e => (e.kind === 'copy-token' || e.kind === 'copy-of') && e.bind);
      if (ci >= 0 && fx[ci + 1]?.kind === 'grant-keyword' && fx[ci + 1].bind === fx[ci].bind) {
        const g = fx[ci + 1];
        const kw = String(g.keyword || '');
        hit = { ...hit, effects: fx.map((e, i) => i === ci + 1 ? { kind: 'grant-keyword-recent', keyword: kw.charAt(0).toUpperCase() + kw.slice(1), expires: g.expires || null } : e) };
      }
    }
    if (COMPILE_DEPTH === 0 && hit.supported && /\bcopy of [^"]*?\bsacrifice it\b/i.test(String(text))) {
      const fx = hit.effects || [];
      const ci = fx.findIndex(e => e.kind === 'copy-token' || e.kind === 'copy-of');
      if (ci >= 0) hit = { ...hit, effects: fx.map((e, i) => (i > ci && e.kind === 'delay' && (e.effects || []).some(x => x.kind === 'sacrifice' && x.bind === 'sourceId'))
        ? { ...e, effects: e.effects.map(x => x.kind === 'sacrifice' && x.bind === 'sourceId' ? { kind: 'sacrifice-ids', fromBind: '__recent' } : x) } : e) };
    }
    // batch 44 review: "sacrifice / tap this creature unless you pay {E}{E}" (Lathnu Hellion, Electrozoa, Static Prison) read {E} as a mana
    // cost nobody can pay, so the permanent was always sacrificed: the energy is the payment.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects || []).some(e => e.kind === 'may-pay' && /^(?:\{E\})+$/i.test(String(e.cost || '')) && !e.energy))
      hit = { ...hit, effects: hit.effects.map(e => e.kind === 'may-pay' && /^(?:\{E\})+$/i.test(String(e.cost || '')) && !e.energy ? { ...e, cost: '', energy: (String(e.cost).match(/\{E\}/gi) || []).length } : e) };
    // batch 47 review: "return up to one target … card from your graveyard" was a required pick whenever a card qualified: the graveyard
    // target is optional (requirements.js offers "none" for it), and an unanswered pick does nothing.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bup to one target [^.]*?\bcards? (?:from|in) (?:your|a|an opponent's|target player's) graveyard\b/i.test(String(text))) {
      const g = (hit.requirements || []).filter(r => r.kind === 'graveyard-target');
      const onG = g.length === 1 ? hit.effects.filter(e => e.bind === g[0].bind) : [];   // batch 50 review: also "exile up to one target card from a graveyard" (Hazel's Brewmaster, Lord Skitter)
      if (g.length === 1 && !g[0].optional && (text.match(/\btarget\b/gi) || []).length === 1 && onG.length === 1 && (onG[0].kind === 'return-from-graveyard' || (onG[0].kind === 'move-zone' && onG[0].to === 'exile')) && (hit.effects.length === 1 || onG[0].kind === 'move-zone'))
        hit = { ...hit, requirements: hit.requirements.map(r => r === g[0] ? { ...r, optional: true } : r) };
    }
    // batch 54 review: "and all other … with the same name as that …" stayed inside the target scope and only the target was hit (Maelstrom Pulse).
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => r.kind === 'target' && / and all other .+ with the same name as that \w+$/.test(String(r.scope || '')))) {
      const rq = hit.requirements.filter(r => r.kind === 'target'), r0 = rq[0];
      const sm = rq.length === 1 ? /^(target .+?) and all other (nonland )?(permanent|creature|land|artifact|enchantment)s( (?:its controller|that player) controls| your opponents control)? with the same name as that \w+$/.exec(String(r0.scope)) : null;
      const on = hit.effects.filter(e => e.bind === r0?.bind);
      if (sm && hit.effects.length === 1 && on.length === 1 && ['destroy', 'exile', 'bounce'].includes(on[0].kind) && !/ and all other /.test(sm[1])) {
        const who = !sm[4] ? 'all' : / your opponents /.test(sm[4]) ? 'opponents' : 'same';
        hit = { ...hit, effects: [{ kind: 'b54r-same-name', bind: r0.bind, inner: on[0], noun: sm[3], nonland: !!sm[2], who }], requirements: hit.requirements.map(r => r === r0 ? { ...r, scope: sm[1], label: sm[1] } : r) };
      } else hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => r.kind === 'graveyard-target' && / and all other cards with the same name as that card\b/.test(String(r.scope || '')))) {
      const rq = hit.requirements.filter(r => r.kind === 'graveyard-target'), r0 = rq[0];
      const sm = rq.length === 1 ? /^(target .+? card) and all other cards with the same name as that card (?:in|from) your graveyard$/.exec(String(r0.scope)) : null;
      const on = hit.effects.filter(e => e.bind === r0?.bind);
      if (sm && hit.requirements.length === 1 && on.length === 1 && on[0].kind === 'return-from-graveyard')
        hit = { ...hit, effects: hit.effects.map(e => e === on[0] ? { kind: 'b54r-same-name-gy', bind: r0.bind, inner: on[0] } : e), requirements: [{ ...r0, scope: `${sm[1]} from your graveyard`, label: `${sm[1]} from your graveyard` }] };
      else hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // batch 55 review: "draw a card, then you may put a land card from your hand onto the battlefield" (Spelunking, H.E.R.B.I.E., Pendant of
    // Prosperity): the hand-card choice is gathered before the draw, so offer the cards about to be drawn too (requirements.js plusDraw).
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects || []).some(e => /^hand-to-battlefield(?:-any)?$/.test(e.kind))) {
      let n = 0; const reqs = (hit.requirements || []).slice(); let changed = false;
      for (const e of hit.effects) {
        if (e.kind === 'draw' && !e.bind && (!e.scope || e.scope === 'you') && typeof e.amount === 'number') n += e.amount;
        if (/^hand-to-battlefield(?:-any)?$/.test(e.kind) && n) { const i = reqs.findIndex(r => r.bind === e.bind && r.kind === 'hand-card' && !r.plusDraw && !r.plusDrawAmount && !r.plusDrawBind); if (i >= 0) { reqs[i] = { ...reqs[i], plusDraw: n }; changed = true; } }
      }
      if (changed) hit = { ...hit, requirements: reqs };
    }
    // batch 55 review: "You may reveal an Angel card, a Demon card, and/or a Dragon card from among them" (Kaalia, Zenith Seeker, Harper
    // Recruiter, Sludge Titan, In the Presence of Ages …) was one pick of one card with the whole list as its filter: one pick per kind.
    if (COMPILE_DEPTH === 0 && hit.supported && [...(hit.effects || []), ...(hit.requirements || [])].some(e => e.kind === 'dig' && (e.picks || []).some(p => / and\/or /.test(String(p.filter || ''))))) {
      const split = picks => picks.flatMap(p => {
        if (!/ and\/or /.test(String(p.filter || ''))) return [p];
        if (p.max !== 1 || p.min !== 0 || p.all) return [{ ...p, b55Bad: true }];
        return String(p.filter).split(/,? and\/or |, /).map(x => x.trim().replace(/^an? /i, '').replace(/ cards?$/i, '')).filter(Boolean).map(f => ({ ...p, filter: f }));
      });
      const fix = e => (e.kind === 'dig' && e.picks ? { ...e, picks: split(e.picks) } : e);
      hit = { ...hit, effects: hit.effects.map(fix), requirements: hit.requirements.map(fix) };
      if ([...hit.effects, ...hit.requirements].some(e => (e.picks || []).some(p => p.b55Bad))) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // batch 54 review: any other target scope that swallowed "and all/each …" (Legions to Ashes, Eaten by Spiders, Essence Reliquary, Chandra's
    // −10 "target player and each creature and planeswalker they control") hit only the target: by hand. Scan after batch 54: also
    // ", and that creature doesn't untap …" (Winterthorn Blessing) and ", and creatures that player controls … can't block" (The Motherlode).
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => /^(?:target|graveyard-target|multi-target)$/.test(r.kind) && / and (?:all|each) |, and (?:that|those|creatures|it|they|its|their)\b/.test(String(r.scope || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 52 review: "Each creature you control with … deals damage equal to its power to target …" read as one hit with the source's power: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\beach (?:other )?(?:[A-Z][a-z]+ )?creatures? you control\b[^.]*\bdeals? damage equal to its power to (?:target|any target|up to one target)\b/i.test(String(text)) && (hit.effects || []).some(e => e.kind === 'set-x' && e.amount?.kind === 'source-power'))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 52 review: "target Forest, green enchantment, or green planeswalker" (Nissa's Defeat): the colour word is checked against the Forest
    // too, so the land could never be chosen: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => /\b(?:forest|island|swamp|mountain|plains), (?:white|blue|black|red|green) /.test(String(r.scope || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 47 review: a graveyard target with a real creature type that the frozen creature-type list lacks ("target Villain card",
    // "target Faerie card": Decoy Ploy) is not filtered by requirements.js, so any card was offered: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => r.kind === 'graveyard-target' || r.kind === 'graveyard-multi')
      && /\btarget (?:another |other )?(?:Hero|Villain|Faerie|Sorcerer|Officer|Spy|Tiefling|Lord|Toy|Symbiote|Astartes|Klingon|Borg|Vulcan|Time Lord)(?: or [A-Z][a-z]+)? (?:creature |permanent )?cards?\b/.test(String(text)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 46 review: (1) "create a token that's a copy of another target attacking creature and that's tapped and attacking" / "…, tapped
    // and attacking" (Flamerush Rider) left "tapped and attacking" inside the target scope and made an untapped, non-attacking copy: the
    // token enters tapped and attacking (as "The token enters tapped and attacking" reads). (2) "Exile target … card from your graveyard.
    // Copy it. You may cast the copy." (Founding the Third Path III) read "Copy it" as a copy of a stack object: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported) {
      const TA = /,? (?:and that's )?tapped and attacking$/i;
      const fx = hit.effects || [], ci = fx.findIndex(e => e.kind === 'copy-token' && e.bind);
      const rq = ci >= 0 ? (hit.requirements || []).find(r => r.bind === fx[ci].bind && TA.test(String(r.scope || ''))) : null;
      if (rq && fx[ci + 1]?.kind !== 'b150B-attack-last')
        hit = { ...hit, effects: [...fx.slice(0, ci), { ...fx[ci], tapped: true }, { kind: 'b150B-attack-last' }, ...fx.slice(ci + 1)],
          requirements: hit.requirements.map(r => r === rq ? { ...r, scope: String(r.scope).replace(TA, ''), label: String(r.label || r.scope).replace(TA, '') } : r) };
      if (/\bfrom (?:your|a) graveyard\. copy it\. you may cast the copy\b/i.test(String(text)) && (hit.effects || []).some(e => e.kind === 'copy-stack'))
        hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // batch 37 review: (1) "that player discards a card" in a trigger asked the CONTROLLER to pick from their own hand while the discard
    // happened for the event player (the pick was not in their hand): the pick now belongs to the discarding player. (2) "Target player …
    // unless that player pays {N}" bound the payer to eventPlayer, which a spell has none of, so nobody was asked: the payer is the target player.
    if (COMPILE_DEPTH === 0 && hit.supported) {
      const reqs = hit.requirements || [];
      let changed = false;
      const fixedReqs = reqs.map(r => {
        const e = (hit.effects || []).find(x => x.kind === 'discard' && x.forPlayerBind && x.cardsBind === r.bind);
        if (e && r.kind === 'discard-cards' && !r.playerBind && (r.scope || 'you') === 'you') { changed = true; return { ...r, playerBind: e.forPlayerBind }; }
        return r;
      });
      const players = reqs.filter(r => r.kind === 'player');
      const fixedFx = (hit.effects || []).map(e => {
        if (e.kind === 'unless-pays' && e.payerBind === 'eventPlayer' && players.length === 1 && /\btarget (?:player|opponent)\b[^.]*\bunless (?:that player|they) pays?\b/i.test(String(text))) { changed = true; return { ...e, payerBind: players[0].bind }; }
        return e;
      });
      if (changed) hit = { ...hit, effects: fixedFx, requirements: fixedReqs };
    }
    // batches 32-36 review: "exile all cards from your hand face down. If you do, put all OTHER cards you own exiled with this artifact into
    // your hand" (Moonring Mirror) returned the cards it had just exiled too: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\ball other cards you own exiled with\b/i.test(String(text)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 34 review: "deals 4 damage to target creature and 2 damage to that creature's controller" (Chandra's Outrage, Lunge, Forge Devil,
    // Radiating Lightning and ~30 more) kept the second damage inside the target's scope and dropped it. Read it as two sentences
    // ("… deals 4 damage to target creature. … deals 2 damage to that creature's controller."); anything else stays by hand.
    // ("target creature that dealt damage to you this turn" is a real scope: Spear of Heliod.)
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => /\band (?:\d+|x|that much) damage to\b|\bunless\b.*\bdamage to\b/i.test(String(r.scope || '')))) {
      const src = String(text);
      const rw = src.replace(/(^|\.\s+|\n)([^.\n]*?) deals (\d+|X) damage to (target [^.,\n]*?) and (\d+|X) damage to (that creature's controller|its controller|that permanent's controller|you|target [^.,\n]+)\./i,
        (all, pre, subj, a, t1, b, t2) => `${pre}${subj} deals ${a} damage to ${t1}. ${subj} deals ${b} damage to ${/^(?:its|that permanent's) controller$/i.test(t2) ? "that creature's controller" : t2}.`);
      const r2 = rw !== src ? compileEffectText(rw, opts) : null;
      hit = r2 && r2.supported && (r2.effects || []).filter(e => e.kind === 'damage').length >= 2 && (r2.requirements || []).some(r => r.kind === 'target' && r.bind === 'target0')
        && !(r2.requirements || []).some(r => /\bdamage to\b|\band\b|\bthat (?:player|planeswalker)\b/i.test(String(r.scope || ''))) ? r2 : { ...hit, supported: false, effects: [], requirements: [], unsupported: [src] };
    }
    // batch 31 review: "Destroy target blocking creature at end of combat" (Silent Assassin) destroyed at once, with "at end of combat" left
    // in the target's scope: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => /\bat end of combat\b/i.test(String(r.scope || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 24 review: "Destroy target creature you control and target creature an opponent controls" read as ONE target whose scope is
    // the whole phrase (only one creature, or none, could be chosen): by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => r.kind === 'target' && /\band target\b/i.test(String(r.scope || ''))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 24 review: "create … Equipment artifact token named Axe … When you do, attach it to target creature" (Dáin Ironfoot) attached the
    // source instead of the new Equipment; "draw a card for each creature you control with toughness greater than its power" (Plagon) read
    // the source's power. Both stay by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (
      (/\bcreate [^.]*\bEquipment\b[^.]*\btoken\b[^]*\battach it to\b/i.test(String(text)) && hit.effects.some(e => e.kind === 'attach' && e.equipmentBind === 'sourceId'))
      || (/\bwith toughness greater than its power\b/i.test(String(text)) && JSON.stringify(hit.effects).includes('"source-power"'))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 23 review: "it becomes a copy of up to one other target creature" (Fleeting Reflection) came out as an empty animate: by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bbecomes? a copy of\b/i.test(String(text)) && !hit.effects.some(e => /copy|clone/i.test(String(e.kind))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 22 review (old readers the batch 22 agents flagged): "Target creature you control deals damage equal to its power to target creature
    // with flying" (Wing Puncture) dealt the damage to the first creature itself; "… counter on that creature if its power is less than …" dropped
    // the "if"; "if it had counters on it, … that many … on target creature" (Reyhan) checked the new target's counters. All stay by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (
      (/\bdeals damage equal to its power to (?:another )?target\b/i.test(String(text)) && hit.effects.some(e => e.kind === 'damage' && e.bind === 'target0') && hit.effects.some(e => e.kind === 'set-x' && e.amount?.kind === 'bound-power' && e.amount?.bind === 'target0'))
      || (/\bcounters? on [^.]* if its power is less than\b/i.test(String(text)) && hit.effects.every(e => e.kind === 'counter'))
      || (/\bif it had [^.]*counters? on it\b/i.test(String(text)) && hit.effects.some(e => e.kind === 'condition' && e.test === 'b113-ref-counters' && /^target\d+$/.test(String(e.bind || ''))))
      // two target requirements sharing one bind (Ral Zarek "tap target permanent, then untap another target permanent" untapped the same one;
      // Knockout Maneuver, Signature Slam, Diaochan, Cracked Earth Technique); an animate whose keywords swallowed "base power and toughness" (Halsin)
      || (() => { const b = (hit.requirements || []).filter(r => r.kind === 'target' && r.bind).map(r => r.bind); return new Set(b).size < b.length; })()
      || hit.effects.some(e => e.kind === 'animate' && (e.keywords || []).some(k => /\b(?:base power|toughness)\b/i.test(String(k))))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 21 review: "a +1/+1 counter on that creature and a lifelink counter on this creature" / "… on it if it's a creature and a loyalty
    // counter on it if it's a planeswalker" (Forge of Heroes) kept only the first half; a draw/life/damage amount that was not understood
    // ("cards equal to the number of counters it had on it") came out as null. Both stay by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bput an? [a-z+\/0-9-]+ counters? on [^.]*? and an? [a-z+\/0-9-]+ counters? on\b/i.test(String(text)) && hit.effects.filter(e => /^counter(?:-each)?$/.test(e.kind)).length < 2)
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => /^(?:draw|life|damage|mill|discard)$/.test(e.kind) && 'amount' in e && e.amount === null))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 20 review: "choose a number between 0 and N" only means something when the same text uses "the chosen number" (Expel the
    // Interlopers); on its own (Shapeshifter's upkeep choice feeds its power and toughness) it stays by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.requirements || []).some(r => r.kind === 'number' && /^Choose a number between/i.test(String(r.label || ''))) && !/\bthe chosen number\b/i.test(String(text)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 18 review: "Target creature you control gets +2/+1 … Each other creature you control gets +1/+1" (Phalanx Tactics): "other" is other
    // than the target, so the target is left out of the mass pump instead of the source.
    if (COMPILE_DEPTH === 0 && hit.supported && /\btarget creature\b[^.]*\.\s*(?:each other creature\b|put [^.]*? counters? on each other creature\b)/i.test(String(text))) {   // b141A: counters too
      const tb = (hit.requirements || []).find(r => r.kind === 'target' && /creature/.test(String(r.scope || '')))?.bind;
      if (tb) hit = { ...hit, effects: hit.effects.map(e => (e.kind === 'pump-each' && e.exceptSource ? (({ exceptSource, ...rest }) => ({ ...rest, exceptBind: tb }))(e) : e.kind === 'counter-each' && e.other ? (({ other, ...rest }) => ({ ...rest, exceptBind: tb }))(e) : e)) };
    }
    // batch 16 review: "deals 1 damage to any target. If that land is a Mountain, … instead" (Akoum Hellkite): "that land" is the land that
    // entered, not the damage target, so a land check bound to a target whose scope names no land reads the event card.
    if (COMPILE_DEPTH === 0 && hit.supported && /\bif that land is\b/i.test(String(text)) && hit.effects.some(e => e.kind === 'condition' && e.test === 'b113-ref-is' && /^target\d+$/.test(String(e.bind || '')) && !/\bland\b/i.test(String((hit.requirements || []).find(r => r.bind === e.bind)?.scope || ''))))
      hit = { ...hit, effects: hit.effects.map(e => (e.kind === 'condition' && e.test === 'b113-ref-is' && /^target\d+$/.test(String(e.bind || '')) && !/\bland\b/i.test(String((hit.requirements || []).find(r => r.bind === e.bind)?.scope || '')) ? { ...e, bind: 'eventCard' } : e)) };
    // batch 15 review: "exile Sorin of House Markov, then return him to the battlefield transformed": the card comes back from exile.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.kind === 'return-self-graveyard' && hit.effects.slice(0, k).some(x => x.kind === 'exile-self')) && !/\bfrom (?:your|its owner's|a) graveyard\b/i.test(String(text)))
      hit = { ...hit, effects: hit.effects.map((e, k) => (e.kind === 'return-self-graveyard' && hit.effects.slice(0, k).some(x => x.kind === 'exile-self') ? { ...e, fromExile: true } : e)) };
    // batch 15 review: "Target opponent reveals their hand … If you control a Warrior, that player loses 2 life." (Diplomacy of the Wastes,
    // Vengeance Mission): "that player" after one target player is that target, not the trigger's event player.
    { const pq = hit.requirements.filter(q => q.kind === 'player');
      if (COMPILE_DEPTH === 0 && hit.supported && pq.length === 1 && /\btarget (?:player|opponent)\b[\s\S]*\bthat player\b/i.test(String(text)) && hit.effects.some(e => e.forPlayerBind === 'eventPlayer' || e.playerBind === 'eventPlayer'))
        hit = { ...hit, effects: hit.effects.map(e => (e.forPlayerBind === 'eventPlayer' || e.playerBind === 'eventPlayer' ? { ...e, ...(e.forPlayerBind === 'eventPlayer' ? { forPlayerBind: pq[0].bind } : {}), ...(e.playerBind === 'eventPlayer' ? { playerBind: pq[0].bind } : {}) } : e)) }; }
    // batch 22 review: "target opponent … That player / They …" still read as the trigger's player after the rebind above (a spell or
    // ability has none), so nothing happened (Stinging Vitriol's discard, Keeper of the Flame's damage): by hand.
    if (COMPILE_DEPTH === 0 && hit.supported && /\btarget (?:player|opponent)\b[^]*?\b(?:that player|they|them|their)\b/i.test(String(text)) && !/\b(?:that player|they|them|their)\b[^]*?\btarget (?:player|opponent)\b/i.test(String(text))
      && (hit.requirements || []).some(r => r.kind === 'player' || (r.kind === 'target' && /\b(?:player|opponent)\b/i.test(String(r.scope || '')) && !/\b(?:controls|graveyard|hand)\b/i.test(String(r.scope || ''))))
      && /"(?:bind|playerBind|forPlayerBind)":"eventPlayer"/.test(JSON.stringify([hit.effects, hit.requirements])))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 14 review: "Put three +1/+1 counters on target artifact you control. If it isn't a creature, it becomes a 0/0 Robot creature"
    // (Does Machines): the condition read the target but "it becomes" bound the trigger's event card. The change follows the condition.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.kind === 'animate' && e.bind === 'eventCard' && hit.effects[k - 1]?.kind === 'condition' && hit.effects[k - 1].test === 'b113-ref-is' && /^target\d+$/.test(String(hit.effects[k - 1].bind || ''))))
      hit = { ...hit, effects: hit.effects.map((e, k) => (e.kind === 'animate' && e.bind === 'eventCard' && hit.effects[k - 1]?.kind === 'condition' && hit.effects[k - 1].test === 'b113-ref-is' && /^target\d+$/.test(String(hit.effects[k - 1].bind || '')) ? { ...e, bind: hit.effects[k - 1].bind } : e)) };
    // batch 10 review: "That spell's controller may draw a card" (Vex): the other player's choice was dropped (a forced draw); stays by
    // hand until it is asked of that player. ("may draw up to two cards at the beginning of the next turn's upkeep", Arcane Denial, asks
    // that player at the upkeep.)
    if (COMPILE_DEPTH === 0 && hit.supported && /\b(?:that spell's|its|that creature's|that permanent's) controller may draw (?!up to)/i.test(String(text)) && !hit.requirements.some(q => q.kind === 'b49-they-may'))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // batch 9 review: "You may put a card from your hand on the bottom of your library. If you do, draw a card." (Fire Prophecy): with
    // an empty hand nothing is put there, so the draw must not happen.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.kind === 'condition' && e.test === 'chosen' && e.skip === 2 && hit.effects[k + 1]?.kind === 'b119A-hand-bottom')) {
      const fx = []; hit.effects.forEach((e, k) => { if (e.kind === 'condition' && e.test === 'chosen' && e.skip === 2 && hit.effects[k + 1]?.kind === 'b119A-hand-bottom') { fx.push({ ...e, skip: 3 }, hit.effects[k + 1], { kind: 'condition', test: 'done', skip: 1 }); } else if (!(k > 0 && fx.length && hit.effects[k - 1]?.kind === 'condition' && hit.effects[k - 1].skip === 2 && e.kind === 'b119A-hand-bottom')) fx.push(e); });
      hit = { ...hit, effects: fx };
    }
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.b117AFirst && k > 0)) hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };   // b117A: "create that many creature tokens" reads the trigger's amount, only right as the first instruction
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'b114-self-bottom') && !(hit.effects[0].kind === 'b114-self-bottom' || (hit.effects[0].kind === 'condition' && hit.effects[1]?.kind === 'b114-self-bottom')))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };   // "it" after another instruction is that instruction's card
    // "sacrifice it. If you do, it deals 4 damage to each creature blocking it." (Ib Halfheart): "it" is the sacrificed creature, not this card
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some((e, k) => e.attacker === 'it' && hit.effects.slice(0, k).some(x => x.kind !== 'condition')))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'b114-permit')) {
      const at = hit.effects.findIndex(e => e.kind === 'b114-permit');
      if (!hit.effects.slice(0, at).some(e => /exile|impulse|b114-exile-until|zone-each/.test(e.kind) || (e.kind === 'dig' && (e.picks || []).some(p => /exile/.test(p.to || ''))))) {
        // Not after an exile: read the text again the way it was read before batch 2 (Tablet of Discovery's "mill a card. You may play that card").
        NO_PERMIT_B114 = true;
        try { hit = compileEffectTextUncached(text, opts); } finally { NO_PERMIT_B114 = false; }
      }
    }
    // Phase 14: "If excess damage was dealt … this way, create that many …" counts the excess, not the trigger's amount.
    if (hit.supported && hit.effects.some(e => e.kind === 'condition' && e.test === 'b114-way-excess')) {
      const at = hit.effects.findIndex(e => e.kind === 'condition' && e.test === 'b114-way-excess');
      hit = { ...hit, effects: hit.effects.map((e, i) => i > at && e.amount?.kind === 'binding' && e.amount.bind === 'eventAmount' ? { ...e, amount: { kind: 'b114-excess' } } : e) };
    }
    // Phase 14 batch 5 review. "draw that many cards and add that much {R}" after a discard (Neheb): the discarded count, not the trigger's.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => THAT_MANY_SETTERS_B115.has(e.kind))) {
      const at = hit.effects.findIndex(e => THAT_MANY_SETTERS_B115.has(e.kind));
      hit = { ...hit, effects: hit.effects.map((e, i) => i > at && e.kind === 'add-mana' && e.amount?.kind === 'binding' && e.amount.bind === 'eventAmount' ? { ...e, amount: { kind: 'binding', bind: 'thatMany' } } : e) };
    }
    // "create a 1/1 Thopter … token with flying for each +1/+1 counter on this creature" (Hangarback Walker, Wingmantle Chaplain): the
    // "for each" is the number of tokens, not part of the keyword. Read again with the count first, then give the keywords back.
    if (COMPILE_DEPTH === 0 && hit.supported && hit.effects.some(e => e.kind === 'create-token' && (e.keywords || []).some(k => /\bfor each\b/i.test(String(k))))) {
      const m = String(text).match(/\btokens? with ([a-z ,]+?) for each ([^.]+)\./i), kws = m ? m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map(x => x.trim()).filter(Boolean) : [];
      const again = m && compileEffectTextUncached(String(text).replace(m[0], `token for each ${m[2]}.`), opts);
      hit = again?.supported && again.effects.filter(e => e.kind === 'create-token').length === 1 && typeof again.effects.find(e => e.kind === 'create-token').amount === 'object'
        ? { ...again, ...('raw' in hit ? { raw: hit.raw } : {}), effects: again.effects.map(e => e.kind === 'create-token' ? { ...e, keywords: [...new Set([...(e.keywords || []), ...kws])] } : e) }
        : { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    }
    // Batch 6 review: "it / that creature doesn't untap …" in a trigger with nothing targeted (Stitcher's Graft, Apes of Rath; Wall of
    // Frost: the creature it blocked). Read on the whole text only, so a target named in another sentence still wins.
    if (COMPILE_DEPTH === 0 && hit.supported && !hit.requirements.some(q => q.kind === 'target') && hit.effects.some(e => e.kind === 'skip-untap' && e.bind === 'lastTarget'))
      hit = { ...hit, effects: hit.effects.map(e => e.kind === 'skip-untap' && e.bind === 'lastTarget' ? { ...e, bind: 'thatCard' } : e) };
    // Misreads: "sacrifice it. When you do, … target …" sacrificed the target (Claim the Kingdom); "exile that card instead of putting it into
    // your graveyard as it resolves" (Feather) exiled the spell off the stack; a token keyword "flying for each …" (Wingmantle Chaplain);
    // "enchanted artifact's controller" read as the artifact (Gremlin Infestation).
    if (COMPILE_DEPTH === 0 && hit.supported && (hit.effects.some(e => e.kind === 'sacrifice' && /^target/.test(String(e.bind || '')) && /\bsacrifice (?:it|this \w+)\b/i.test(String(text)) && !/\bsacrifice target\b/i.test(String(text)))
      || /\binstead of putting it into (?:your|its owner's) graveyard as it resolves\b/i.test(String(text))
      || hit.effects.some(e => e.bind === '__attached' && /\benchanted [a-z]+'s controller\b/i.test(String(text)) && /^(?:damage|life|lose-life|draw|discard)$/.test(e.kind))))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    // Build 110: a target description that swallowed the next instruction ("target creature and create a Food token") was misread.
    if (hit.supported && hit.requirements.some(q => unenforceableLimit(q.scope)))   // not a limit the target choice can enforce
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (hit.supported && hit.requirements.some(q => /\btarget [a-z ,'-]*? (?:and|then) (?:create|draw|put|return|exile|destroy|sacrifice|gain|lose|discard|tap|untap|mill|scry|search|investigate|you)\b/i.test(`${q.scope || ''}`)))
      hit = { ...hit, supported: false, effects: [], requirements: [], unsupported: [String(text)] };
    if (COMPILE_CACHE.size > 20000) COMPILE_CACHE.clear();
    COMPILE_CACHE.set(key, hit);
  }
  return structuredClone(hit);
}
// Voting (Will of the council, Council's dilemma): "Starting with you, each player votes for A or B." then "If A gets more votes,
// X. If B gets more votes or the vote is tied, Y." and/or "For each A vote, X." Each player is asked their own vote
// (requirements.js 'vote'); outcomes that need further choices are left unsupported (by hand).
function compileVote(raw, sourceName, allowGuidedFallback) {
  const m = raw.match(/^(?:[A-Z][^—\n]*—\s*)?starting with you, each player votes for (\w+) or (\w+)\.\s*([\s\S]+)$/i);
  if (!m) return null;
  const [, a, b, rest] = m, effects = [], requirements = [{ kind: 'vote', bind: 'votes', options: [a.toLowerCase(), b.toLowerCase()], label: `vote for ${a} or ${b}` }], unsupported = [];
  const sub = t => { const r = compileEffectTextUncached(t, { sourceName, allowGuidedFallback }); return r.supported && !(r.requirements || []).length ? r.effects : null; };
  let left = rest.trim();
  const more = /^If (\w+) gets more votes, ([^.]+)\.\s*If (\w+) gets more votes or the vote is tied, ([^.]+)\.\s*/i.exec(left);
  if (more) {
    const e1 = sub(`${more[2]}.`), e2 = sub(`${more[4]}.`);
    if (!e1 || !e2) return { effects: [], requirements, unsupported: [left], supported: false };
    effects.push({ kind: 'vote-branch', win: more[1].toLowerCase(), tieTo: more[3].toLowerCase(), ifWin: e1, ifNot: e2 });
    left = left.slice(more[0].length);
  }
  for (let f; (f = /^For each (\w+) vote, ([^.]+)\.\s*/i.exec(left)); left = left.slice(f[0].length)) {
    const e = sub(`${f[2]}.`);
    if (!e) { unsupported.push(f[0].trim()); continue; }
    effects.push({ kind: 'vote-repeat', option: f[1].toLowerCase(), effects: e });
  }
  if (left.trim()) unsupported.push(left.trim());
  return { effects, requirements, unsupported, supported: !unsupported.length && effects.length > 0 };
}
// Build 77: "… life equal to this creature's power." is the same as "… X life, where X is this creature's power." (and so for
// cards milled, cards drawn and tokens made), which the readers below already understand.
let EQUAL_TO_BUSY = false;
function equalToAsX(clause) {
  // Build 79: a clause after a trigger's comma starts lowercase ("target attacking creature gets +1/+0 …"); some readers only know
  // the capitalised form. Tried only when the clause as written is not understood.
  if (!EQUAL_TO_BUSY && /^[a-z]/.test(clause)) {
    const up = clause[0].toUpperCase() + clause.slice(1);
    EQUAL_TO_BUSY = true;
    let use = null;
    try { if (compileEffectTextUncached(clause, {}).unsupported.length && !compileEffectTextUncached(up, {}).unsupported.length) use = up; } catch { } finally { EQUAL_TO_BUSY = false; }
    if (use) return use;
  }
  // A pronoun subject ("It deals damage equal to its power …") is read with the sentence before it; left alone.
  if (EQUAL_TO_BUSY || /\bX\b/.test(clause) || !/ equal to | for each /i.test(clause) || /^(?:It|They|That (?:creature|permanent))\b/.test(clause)) return clause;
  const x = clause
    .replace(/^(.*?\b(?:lose|loses|gain|gains)) life equal to ([^.,]+?)\.$/i, '$1 X life, where X is $2.')
    .replace(/^(.*?\bmills?) cards equal to ([^.,]+?)\.$/i, '$1 X cards, where X is $2.')
    .replace(/^(.*?\bdeals?) damage equal to (.+?) to ((?:any target|target [^.,]+?|each [^.,]+?))\.$/i, '$1 X damage to $3, where X is $2.')
    .replace(/^(.*?\bdeals?) damage to (any target|target [^.,]+?|each [^.,]+?|that player|that creature|it|you) equal to (.+?)\.$/i, '$1 X damage to $2, where X is $3.')
    .replace(/^(.*?\bdeals?) 1 damage to (any target|target [^.,]+?|each [^.,]+?|that player|you) for each (.+?)\.$/i, '$1 X damage to $2, where X is the number of $3.')
    .replace(/^(.*?\bdeals?) (2|3|4|5) damage to (any target|target [^.,]+?|each [^.,]+?|that player|you) for each (.+?)\.$/i, '$1 X damage to $3, where X is $2 times the number of $4.')
    .replace(/^(.*?\b(?:lose|loses|gain|gains)) 1 life for each (.+?)\.$/i, '$1 X life, where X is the number of $2.')
    .replace(/^(.*?\b(?:lose|loses|gain|gains)) (2|3|4|5) life for each (.+?)\.$/i, '$1 X life, where X is $2 times the number of $3.')
    .replace(/^(.*?\bmills?) a card for each (.+?)\.$/i, '$1 X cards, where X is the number of $2.')
    .replace(/^(.*?\bdraws?) a card for each (.+?)\.$/i, '$1 X cards, where X is the number of $2.')
    .replace(/^(.*?\b[Pp]ut) (?:a|an) ([+-]\d+\/[+-]\d+|[a-z]+) counter on (.+?) for each (.+?)\.$/i, '$1 X $2 counters on $3, where X is the number of $4.')
    .replace(/^(.*?\bdraws?) cards equal to ([^.,]+?)\.$/i, '$1 X cards, where X is $2.')
    // Domain: "gets +1/+1 until end of turn for each basic land type among lands you control" (one more per type: X of them)
    .replace(/^((?:Domain — )?Until end of turn, .+? gains? .+? and gets?) ([+-])1\/([+-])1 for each (basic land types? among lands you control)\.$/i, '$1 $2X/$3X, where X is the number of $4.')
    .replace(/^((?:Domain — )?)Until end of turn, (this creature|target creature|[A-Z][^,]*?) (gets?) ([+-])1\/([+-])1 for each (basic land types? among lands you control)\.$/i, '$1$2 $3 $4X/$5X until end of turn, where X is the number of $6.')
    .replace(/^((?:Domain — )?[^.]+? gets?) ([+-])1\/([+-])1 until end of turn for each (basic land types? among lands you control)\.$/i, '$1 $2X/$3X until end of turn, where X is the number of $4.')
    .replace(/^((?:Domain — )?(?:Target player|Each opponent|You) discards?) a card for each (basic land types? among lands you control)\.$/i, '$1 X cards, where X is the number of $2.')
    .replace(/^(.*?\bcreates?) a number of (.+? tokens(?: with [^.]+?)?) equal to ([^.,]+?)\.$/i, '$1 X $2, where X is $3.');
  if (x === clause) return clause;
  // Only when the wording as printed is not understood and the X form is (the readers use the whole sentence).
  EQUAL_TO_BUSY = true;
  try { if (!compileEffectTextUncached(clause, {}).unsupported.length) return clause; return compileEffectTextUncached(x, {}).unsupported.length ? clause : x; } catch { return clause; } finally { EQUAL_TO_BUSY = false; }
}
let COMPILE_DEPTH = 0;
function compileEffectTextUncached(text, opts = {}) {
  COMPILE_DEPTH++;
  const was = setSourceNameB113(opts.sourceName);
  try { return compileEffectTextUncachedInner(text, opts); } finally { COMPILE_DEPTH--; setSourceNameB113(was); }
}
function compileEffectTextUncachedInner(text0, { sourceName = 'Effect', allowGuidedFallback = false } = {}) {
  const text = stripGraveyardTriggerB116A(String(text0 ?? '').replace(/^\s*(?:Devoid|Changeling)(?:\s*\([^)\n]*\))?\s*\n/i, ''));   // b118B: a spell's first line "Devoid (This card has no color.)" is not an effect   // b116A: an instant's "Whenever …, return this card from your graveyard" line is a trigger (read from the whole card), not part of the spell
  const vote = compileVote(cleanOracle(text), sourceName, allowGuidedFallback);
  if (vote) return vote;
  { const w7 = compileWholeB117B(cleanOracle(text), sourceName) || compileWholeHandDiffB117B(cleanOracle(text)); if (w7) return { effects: w7.effects, requirements: w7.requirements, unsupported: [], supported: true }; }   // b117B: two sentences that need each other
  { const w21 = compileWholeB121C(cleanOracle(text)); if (w21) return { effects: w21.effects, requirements: [], unsupported: [], supported: true }; }   // b121C: the Hidden enchantments ("it" is this permanent)
  { const whole = compileWholeB116C(cleanOracle(text), t => compileEffectText(t, { sourceName })); if (whole) return { effects: whole.effects, requirements: [], unsupported: [], supported: true }; }   // b116C: whole texts only ("its owner" needs the event's creature)
  const raw = stripGraveyardReturnB146A(rewriteB128A(rewriteB125B(rewriteTextB117B(cleanOracle(text)))));   // b146A: Hammer of Bogardan;   // b128A: ", then reveal cards …" is its own sentence;   // b117B: "Scry N, then reveal the top card"
  // Build 79: wordings that are two sentences in one ("you get {E}{E}, then you may pay eight {E}." — Lightning Runner).
  const raw2 = raw.replace(/, then (you may pay [^.]+\.)/gi, '. Then $1').replace(/, and after this phase, there is an additional combat phase\./gi, '. After this phase, there is an additional combat phase.');
  const clauses = splitSentences(raw2).map(c => c.replace(/^Then if /, 'If ').replace(/^If you pay,/i, 'If you do,')).map(equalToAsX).map((c, k, all) => (/^Sacrifice the creature at the beginning of the next end step\.?$/i.test(c) && /\bonto the battlefield\b/i.test(`${all[k - 2] || ''} ${all[k - 1] || ''}`) ? 'Sacrifice that creature at the beginning of the next end step.' : c));   // b120B: Sneak Attack ("the creature" is the one just put onto the battlefield)
  const parts = [];
  let skipNextClause = false;
  // "… at the beginning of the next turn's upkeep" / "At the beginning of your next main phase, …": the clause is
  // compiled as usual, then its effects are wrapped in a delayed trigger (marks are closed when the next clause starts).
  const delays = [];
  const closeDelay = () => { const d = delays[delays.length - 1]; if (d && d.to === undefined) d.to = parts.length; };
  let skipMore = 0, clauseIndex = -1;
  for (let clause of clauses) {
    clauseIndex++;
    closeDelay();
    if (skipNextClause) { skipNextClause = false; continue; }
    if (skipMore > 0) { skipMore--; continue; }
    // Several sentences that are one instruction ("Look at the top four cards … Put the rest …").
    { const s45 = compileSeqB145A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s45) { parts.push(s45.part); skipMore = s45.consumed - 1; continue; } }   // b145A: Desert's Due
    { const s46 = compileSeqB146A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s46) { parts.push(s46.part); skipMore = s46.consumed - 1; continue; } }   // b146A: Withering Gaze, Game Preserve, Rumbling Ruin
    { const s47 = compileSeqB147A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s47) { parts.push(s47.part); skipMore = s47.consumed - 1; continue; } }   // b147A: Cosmic Horror, Public Execution, Candles of Leng …
    { const s33 = compileSeqB133B(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s33) { parts.push(s33.part); skipMore = s33.consumed - 1; continue; } }   // b133B: Furnace Reins, Fell Beast, Release to Memory, Benefactor's Draught, Shredder's Technique, Sapling of Colfenor
    { const s32 = compileSeqB132A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s32) { if (s32.part.effects.length || s32.part.requirements.length) parts.push(s32.part); skipMore = s32.consumed - 1; continue; } }   // b132A: See the Truth, Day of Black Sun, Storm of Souls, Shelinda, Elven Farsight
    { const s33 = compileSeqB133A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s33) { parts.push(s33.part); skipMore = s33.consumed - 1; continue; } }   // b133A: Assemble the Entmoot, Intellectual Offering, Carnage
    { const s20 = compileSeqB120B(clauses, clauseIndex); if (s20) { parts.push(s20.part); skipMore = s20.consumed - 1; continue; } }   // b120B: counters on each, then "They gain …"
    { const s24a = compileSeqB124A(clauses, clauseIndex); if (s24a) { parts.push(s24a.part); skipMore = s24a.consumed - 1; continue; } }   // b124A: "Those players each discard …" after damage to each opponent
    { const s25b = compileSeqB125B(clauses, clauseIndex, parts, sourceName); if (s25b) { parts.push(s25b.part); skipMore = s25b.consumed - 1; continue; } }   // b125B: Go Blank, Armored Armadillo
    { const s24b = compileSeqB124B(clauses, clauseIndex, parts, sourceName); if (s24b) { parts.push(s24b.part); skipMore = s24b.consumed - 1; continue; } }   // b124B: Sleep, Breathe Your Last
    { const s27b = compileSeqB127B(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s27b) { parts.push(s27b.part); skipMore = s27b.consumed - 1; continue; } }   // b127B: until end of combat, Kry Shield, Inquisition …
    { const s29a = compileSeqB129A(clauses, clauseIndex, parts, sourceName); if (s29a) { parts.push(s29a.part); skipMore = s29a.consumed - 1; continue; } }   // b129A: Consuming Aberration, Phelia
    { const s30a = compileSeqB130A(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s30a) { parts.push(s30a.part); skipMore = s30a.consumed - 1; continue; } }   // b130A: Moon-Circuit Hacker
    { const s38 = compileSeqB138B(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s38) { parts.push(s38.part); skipMore = s38.consumed - 1; continue; } }   // b138B: Skull Storm
    { const s28b = compileSeqB128B(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s28b) { parts.push(s28b.part); skipMore = s28b.consumed - 1; continue; } }   // b128B: Wormwood, Fa'adiyah Seer …
    { const s31 = compileSeqB131A(clauses, clauseIndex, parts); if (s31) { if (s31.part.effects.length || s31.part.requirements.length) parts.push(s31.part); skipMore = s31.consumed - 1; continue; } }   // b131A: Tail Swipe, Remand
    { const s31 = compileSeqB131B(clauses, clauseIndex, parts); if (s31) { parts.push(s31.part); skipMore = s31.consumed - 1; continue; } }   // b131B: Tymna, Necrodominance
    { const s32 = compileSeqB132B(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s32) { parts.push(s32.part); skipMore = s32.consumed - 1; continue; } }   // b132B: Pain Distributor, Rakdos the Showstopper
    { const s30 = compileSeqB130C(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s30) { parts.push(s30.part); skipMore = s30.consumed - 1; continue; } }   // b130C: Counterbalance, "of those tokens instead"
    { const s29 = compileSeqB129C(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s29) { parts.push(s29.part); skipMore = s29.consumed - 1; continue; } }   // b129C: Ancient Gold Dragon, Eldrazi Monument, Skydiver, Meren
    { const s28 = compileSeqB128C(clauses, clauseIndex, parts, sourceName, (t, o) => compileEffectText(t, o)); if (s28) { parts.push(s28.part); skipMore = s28.consumed - 1; continue; } }   // b128C: "When that creature dies this turn, …"
    { const s23 = compileSeqB123A(clauses, clauseIndex, parts, sourceName); if (s23) { parts.push(s23.part); skipMore = s23.consumed - 1; continue; } }   // b123A: keywords + a quoted ability; "can't be regenerated" after damage
    { const s7 = compileSeqB117A(clauses, clauseIndex); if (s7) { parts.push(s7.part); skipMore = s7.consumed - 1; continue; } }   // b117A: "Untap one or two target creatures. They each get +2/+2 …"
    const seq = compileCatalogSequence(clauses, clauseIndex, { sourceName, parts });
    if (seq) { parts.push(seq.part); skipMore = seq.consumed - 1; continue; }
    { const s28a = compileSeqB128A(clauses, clauseIndex, sourceName, (t, o) => compileEffectText(t, o)); if (s28a) { parts.push(s28a.part); skipMore = s28a.consumed - 1; continue; } }   // b128A: reveal until two lands / basic land, double power
    let dm = clause.match(/^(.+?),? at the beginning of the next turn'?s upkeep\.?$/i);
    if (dm) { delays.push({ from: parts.length, when: { event: 'upkeep', whose: 'any' } }); clause = `${dm[1]}.`; }
    else if ((dm = clause.match(/^At the beginning of (your|the) next (upkeep|main phase|precombat main phase|end step),\s*(.+)$/i))) {
      delays.push({ from: parts.length, when: { event: /upkeep/i.test(dm[2]) ? 'upkeep' : /end step/i.test(dm[2]) ? 'end-step' : 'precombat-main-start', whose: /your/i.test(dm[1]) ? 'owner' : 'any', ...(/end step/i.test(dm[2]) ? { sameTurn: true } : {}) } });   // the next end step can be this turn's
      clause = dm[3].charAt(0).toUpperCase() + dm[3].slice(1);
    }
    // Pact of Negation: "pay {3}{U}{U}. If you don't, you lose the game." — paying is the player's choice; not paying does the rest.
    const payOr = clause.match(/^(?:you may )?pay ((?:\{[^}]+\})+)\.?$/i);   // b118B: "You may pay {B}. If you don't, …" (Yawgmoth Demon)
    const ifNotPaid = payOr && String(clauses[clauseIndex + 1] || '').match(/^If you don'?t,?\s*(.+)$/i);
    if (ifNotPaid) {
      const inner = compileEffectText(ifNotPaid[1].charAt(0).toUpperCase() + ifNotPaid[1].slice(1), { sourceName });
      if (inner.supported) { parts.push({ effects: [{ kind: 'may-pay', cost: payOr[1], lifeCost: 0, skip: inner.effects.length, invert: true }, ...inner.effects], requirements: inner.requirements, unsupported: [] }); skipNextClause = true; continue; }
    }
    // "…, where X is the number of creatures you control." — X is counted as it resolves.
    const whereX = clause.match(/^(.+?),? where X is (.+?)\.?$/i);
    if (whereX) {
      // The general reader first (owners, zones, lists, "twice", "plus"); then the older readings.
      let expr = parseAmountB101(whereX[2]);
      // "where X is the sacrificed creature's power": what the sacrifice cost remembered (ops.js), not this card's power.
      const sacM = whereX[2].match(/^the sacrificed (?:creature|permanent|artifact|enchantment|land)'s (power|toughness|mana value)$/i);
      // "This creature deals damage equal to its toughness to target creature …" (Steadfast Armasaur)
      if (/^its toughness$/i.test(whereX[2].trim()) && /^(?:this [a-z]+|[A-Z][^ ]*(?: [A-Z][^ ]*)*|SELFNAME|he|she|it)\s+deals?\b/i.test(whereX[1])) expr = { kind: 'source-toughness' };
      if (sacM) expr = { kind: 'binding', bind: /power/i.test(sacM[1]) ? 'sacrificedPower' : /toughness/i.test(sacM[1]) ? 'sacrificedToughness' : 'sacrificedManaValue' };
      if (expr == null && !sacM && /^(?:the number of .+|the greatest power among .+|your devotion to (?:white|blue|black|red|green)|.+?'?s power)$/i.test(whereX[2])) expr = whereXExpr(whereX[2]);
      const inner = expr != null ? compileEffectText(`${whereX[1]}.`, { sourceName }) : null;
      if (inner && inner.supported && JSON.stringify(expr).includes('targetController')) {
        const tq = inner.requirements.filter(r => r.kind === 'target');
        if (tq.length === 1) bindTargetControllerB101(expr, tq[0].bind); else expr = null;
      }
      // "… the number of lands that player controls": the player the sentence targets, else the trigger's player.
      let perPlayer = null;
      if (inner && inner.supported && amountNeedsPlayerB101(expr)) {
        const isPlayerReq = r => r.kind === 'player' || (r.kind === 'target' && /^target (?:player|opponent)$/i.test(r.scope || ''));
        // "that player" after an earlier target player (The Mouth of Sauron: "target player mills three cards. Then … that player's graveyard").
        const prior = /\bthat player\b|\bthey\b|\btheir\b/i.test(whereX[2]) ? [...parts].reverse().flatMap(p => [...(p.requirements || [])].reverse()).find(isPlayerReq) : null;
        const pr = inner.requirements.find(isPlayerReq) || prior;
        const each = inner.effects.find(e => e.forPlayerBind)?.forPlayerBind;
        const named = whereX[2].match(/\btarget (player|opponent)\b/i);
        // "deals damage to each player equal to the number of lands that player controls" (Price of Progress, Acidic Soil):
        // worked out for each player in turn.
        const spread = inner.effects.filter(e => ['each-opponent', 'each-player', 'all-players'].includes(e.scope) || (e.kind === 'damage-each' && e.players && !e.creatures));
        if (!pr && !named && !each && spread.length) {
          const e = spread[0];
          const one = e.kind === 'damage-each' ? { kind: 'damage', amount: 'X', bind: '__each', sourceName: e.sourceName } : ['mill', 'life', 'draw', 'player-counter'].includes(e.kind) ? { ...e, scope: 'you', forPlayerBind: '__each' } : null;
          if (inner.effects.length !== 1 || !one) expr = null;
          else { bindAmountPlayerB101(expr, '__each'); perPlayer = { kind: 'b101-per-player', opponents: e.scope === 'each-opponent' || e.players === 'opponents', x: expr, effects: [one] }; }
        } else if (pr || !named) bindAmountPlayerB101(expr, pr ? pr.bind : (each || 'eventPlayer'));
        else {
          // "… equal to the number of creatures target player controls" (Will of the Mardu, Reap): the count names its own
          // target, chosen first (the other choices may depend on the count).
          const bind = `player${inner.requirements.length + 30}`;
          inner.requirements.unshift({ kind: 'player', bind, scope: named[1].toLowerCase(), label: `target ${named[1].toLowerCase()}` });
          bindAmountPlayerB101(expr, bind);
        }
      }
      if (perPlayer) { parts.push({ effects: [perPlayer], requirements: inner.requirements.filter(r => !(r.kind === 'number' && r.bind === 'X')), unsupported: [] }); continue; }
      // "Target creature gets +X/+0 …, where X is its power" (Berserk, Xenagos): the targeted creature's power, not this card's.
      // "its power" / "that creature's power" (build 102): the creature the instruction targets; with none, the card the
      // trigger is about (the creature that entered, the enchanted creature that died), else this card. A creature
      // sacrificed or chosen in the same ability is not tracked here: left to the player.
      if (inner && inner.supported && /^(?:that creature'?s|its|their) power$/i.test(whereX[2].trim())) {
        const ts = inner.requirements.filter(r => r.kind === 'target' && !/^target (?:player|opponent)$/i.test(r.scope || ''));
        const picked = [...parts, inner].some(p => (p.effects || []).some(e => /^(?:sacrifice|sacrifice-many|choose-permanent)$/.test(e.kind)) || (p.requirements || []).some(r => r.kind === 'choose-permanent' || r.kind === 'card-selection'));
        // The one creature you sacrificed earlier in the ability (Disciple of Bolas, Rupture, Twisted Justice): its last power.
        const sacs = [...parts, inner].flatMap(p => (p.effects || []).filter(e => e.kind === 'sacrifice-many' && Number(e.amount) === 1 && (!e.scope || e.scope === 'you')));   // you, or one target player
        // "X deals X damage to target creature, where X is its power": "its" is the one dealing the damage, not the target.
        const dealer = whereX[1].match(/^(.*?)\bdeals?\b/i);
        const thatOne = /^that creature'?s power$/i.test(whereX[2].trim());
        if (dealer && !thatOne && !/\btarget\b/i.test(dealer[1])) expr = /^(?:it|he|she|that creature)\b/i.test(dealer[1].trim()) ? { kind: 'b101-its-power' } : { kind: 'source-power' };
        else if (ts.length === 1) expr = { kind: 'bound-power', bind: ts[0].bind };
        else if (sacs.length === 1 && !ts.length && thatOne) expr = { kind: 'binding', bind: 'sacrificedPower' };
        else if (ts.length > 1 || picked) expr = null;
        else expr = thatOne ? { kind: 'b101-that-power' } : { kind: 'b101-its-power' };
      }
      if (expr != null && inner && inner.supported) {
        for (const r of inner.requirements) if (r.max === 'X' || r.min === 'X' || r.amount === 'X' || r.total === 'X' || (r.kind === 'graveyard-target' && /mana value x or less/i.test(r.scope || ''))) r.xExpr = expr;   // counted as the choice is made
        parts.push({ effects: [{ kind: 'set-x', amount: expr }, ...inner.effects], requirements: inner.requirements.filter(r => !(r.kind === 'number' && r.bind === 'X')), unsupported: [] });
        continue;
      }
    }
    // "If you control six or more lands, create a token that's a copy of this creature instead." (Scute Swarm) /
    // "Add {B}{B}{B}{B}{B} instead if there are seven or more cards in your graveyard." (Cabal Ritual): the earlier
    // instruction happens only when the condition fails, this one only when it holds.
    const insteadM = clause.match(/^(?:[A-Z][a-z]+(?: [a-z]+)? — )?If (.+?), (.+?) instead\.?$/i) || (m0 => m0 && [m0[0], m0[2], m0[1]])(clause.match(/^(?:[A-Z][a-z]+(?: [a-z]+)? — )?(.+?) instead if (.+?)\.?$/i));
    const insteadCond = insteadM && !/^(?:that creature|it|they|that permanent) /i.test(insteadM[2]) && parseCondition(insteadM[1]);
    const prevPart = parts[parts.length - 1];
    // Batch 1 (Phase 14): "Target creature gets +2/+2 until end of turn. If you control a Knight, that creature gets +4/+4 until end of
    // turn instead." / "This creature deals 2 damage to any target. If …, it deals 4 damage instead.": the pronoun is the earlier
    // target (or, for "it deals", the same damage to the same target), so the replacement uses the earlier choice.
    // b126A: "Brimstone Volley deals 5 damage instead if a creature died this turn": the card's own name (or "this spell/creature") counts as the pronoun, the same damage to the same target.
    const insteadPron = insteadM && (/^(?:that creature|it|that permanent) /i.test(insteadM[2]) || (sourceName && insteadM[2].toLowerCase().startsWith(`${sourceName.toLowerCase()} deals `)) || /^this (?:spell|creature|permanent) deals \w+ damage$/i.test(insteadM[2])) && parseCondition(insteadM[1]);
    if (insteadPron && prevPart && !prevPart.unsupported.length && prevPart.effects.length === 1) {
      const pe = prevPart.effects[0], prevTargets = (prevPart.requirements || []).filter(r => r.kind === 'target');
      let altFx = null;
      const dm = insteadM[2].match(/^(?:it|this (?:spell|creature|permanent)) deals (\w+) damage$/i) || (sourceName && insteadM[2].toLowerCase().startsWith(`${sourceName.toLowerCase()} deals `) ? insteadM[2].match(/ deals (\w+) damage$/i) : null);   // b126A: or the card's own name
      if (dm && pe.kind === 'damage' && numberFromText(dm[1]) != null) altFx = [{ ...pe, amount: numberFromText(dm[1]) }];
      else if (!dm && prevTargets.length === 1 && pe.bind === prevTargets[0].bind) {
        const noun = /creature/i.test(prevTargets[0].scope || '') ? 'target creature' : 'target permanent';
        // b126A: "That creature gets -4/-4 instead if …" keeps the earlier "until end of turn" (Festering Newt)
        const altText = insteadM[2].replace(/^(?:that creature|it|that permanent)/i, noun).replace(/^./, x => x.toUpperCase());
        const alt = compileEffectText(pe.kind === 'pump' && pe.expires === 'cleanup' && /^[^.]*\bgets? [+-]\d+\/[+-]\d+$/i.test(altText) ? `${altText} until end of turn` : altText, { sourceName });
        const at = (alt.requirements || []).filter(r => r.kind === 'target');
        if (alt.supported && !alt.unsupported.length && at.length === 1 && alt.requirements.length === 1 && alt.effects.every(e => !e.bind || e.bind === at[0].bind))
          altFx = alt.effects.map(e => (e.bind === at[0].bind ? { ...e, bind: pe.bind } : e));
      }
      if (altFx) {
        prevPart.effects.unshift({ kind: 'condition', ...insteadPron, negate: true, skip: prevPart.effects.length });
        parts.push({ effects: [{ kind: 'condition', ...insteadPron, skip: altFx.length, failNote: ' ' }, ...altFx], requirements: [], unsupported: [] });
        continue;
      }
    }
    if (insteadCond && prevPart && !prevPart.unsupported.length && prevPart.effects.length) {
      const alt = compileEffectText(insteadM[2].charAt(0).toUpperCase() + insteadM[2].slice(1), { sourceName });
      if (alt.supported) {
        // The replacement reads its own choices: names shared with the sentence it replaces (target0, handCard0) are renamed so each is asked once, for the part that runs.
        const taken = new Set(parts.flatMap(p => p.requirements || []).map(r => r.bind));
        if (alt.requirements.some(r => taken.has(r.bind) && r.kind !== 'target')) { parts.push({ effects: [], requirements: [], unsupported: [clause] }); continue; }
        for (const r of alt.requirements) if (taken.has(r.bind)) {
          const old = r.bind, fresh = `${old}i${parts.length}`;
          r.bind = fresh;
          for (const e of alt.effects) for (const k of Object.keys(e)) if (e[k] === old && /bind$/i.test(k)) e[k] = fresh;
        }
        prevPart.effects.unshift({ kind: 'condition', ...insteadCond, negate: true, skip: prevPart.effects.length });
        parts.push({ effects: [{ kind: 'condition', ...insteadCond, skip: alt.effects.length, failNote: ' ' }, ...alt.effects], requirements: alt.requirements, unsupported: [] });
        continue;
      }
    }
    // "Draw a card if its power is 3 or greater. Otherwise, put two +1/+1 counters on it." (Tribute to the World Tree)
    const trailingIf = clause.match(/^(.+?) if (.+?)\.?$/i);
    const trailingCond = trailingIf && !/\bwould\b/i.test(clause) && (c => (c && c.test === 'b110-card-flag' ? null : c))(parseCondition(trailingIf[2]));   // "Counter target spell if it was kicked": "it" is the target, not this card
    if (trailingCond) {
      let body = compileEffectText(`${trailingIf[1].charAt(0).toUpperCase()}${trailingIf[1].slice(1)}.`, { sourceName });
      // b129A: "That creature also gains trample until end of turn if …": the pronoun is the creature an earlier sentence targeted (Temur Battle Rage), not the event's card.
      { const brT = /^(?:(?:Ferocious|Morbid|Raid|Revolt|Formidable|Delirium|Threshold|Metalcraft|Hellbent) — )?(?:It|That (?:creature|permanent)) /i.test(trailingIf[1]) && bridgePronoun(`${trailingIf[1]}.`, parts, sourceName); if (brT && !brT.unsupported.length) body = { ...brT, supported: true }; }
      if (body.supported) { parts.push({ effects: [{ kind: 'condition', ...trailingCond, skip: body.effects.length }, ...body.effects], requirements: body.requirements, unsupported: [], cond: trailingCond }); continue; }
    }
    const otherwise = clause.match(/^Otherwise,? (.+)$/i);
    const condBefore = otherwise && [...parts].reverse().find(p => p.cond)?.cond;
    if (condBefore) {
      const body = compileEffectText(otherwise[1].charAt(0).toUpperCase() + otherwise[1].slice(1), { sourceName });
      if (body.supported) { parts.push({ effects: [{ kind: 'condition', ...condBefore, negate: true, skip: body.effects.length }, ...body.effects], requirements: body.requirements, unsupported: [] }); continue; }
    }
    // "Those creatures gain indestructible until end of turn." (Inspiring Call, Elspeth): the creatures the sentence before counted or changed.
    const those = clause.match(/^Those creatures gain ([a-z ,]+?) until (end of turn|your next turn)\.?$/i);
    const before = those && [...parts].reverse().flatMap(p => [...p.effects].reverse()).find(e => e.kind === 'counter-each' || e.kind === 'pump-each' || (e.kind === 'draw' && e.amount?.kind === 'count'));
    if (before) {
      const filter = before.filter || before.amount?.filter || 'creature';
      parts.push({ effects: KEYWORD_LIST(those[1]).map(keyword => ({ kind: 'grant-keyword-each', scope: before.scope === 'opponents' ? 'opponents' : 'you', filter, keyword, expires: /next turn/i.test(those[2]) ? 'your-next-turn' : 'cleanup' })), requirements: [], unsupported: [] });
      continue;
    }
    if (tokenRiderB122A(clause, parts)) continue;   // b122A
    // "Create two 1/1 … tokens. They gain haste until end of turn." / "That token gains haste until end of turn."
    const tokenKw = clause.match(/^(?:They|That token|Those tokens|It) gains? ([a-z ,]+?) until end of turn\.?$/i);
    const lastToken = tokenKw && parts[parts.length - 1]?.effects?.slice(-1)[0];
    if (lastToken?.kind === 'create-token') {
      lastToken.tempKeywords = [...(lastToken.tempKeywords || []), ...KEYWORD_LIST(tokenKw[1])];
      continue;
    }
    // "Create a 0/1 Eldrazi Spawn token. It has "Sacrifice this token: Add {C}."" — the token gets that ability.
    const quoted = clause.match(/^(?:It|They|That token|Those tokens|The token|The tokens) (?:has|have) "(.+)"\.?$/i);
    const madeToken = quoted && !/\bbands? with\b/i.test(quoted[1]) && [...parts].reverse().flatMap(p => [...(p.effects || [])].reverse()).find(e => e.kind === 'create-token');
    if (madeToken) { madeToken.oracleText = [madeToken.oracleText, quoted[1].replace(/"$/, '')].filter(Boolean).join('\n'); continue; }
    // Tragic Slip: "Morbid — That creature gets -13/-13 until end of turn instead if a creature died this turn."
    const instead = clause.match(/^(?:[A-Z][a-z]+(?: [a-z]+)? — )?That creature gets ([+-]\d+)\/([+-]\d+) until end of turn instead if a creature died this turn\.?$/i);
    const prevPump = instead && parts[parts.length - 1]?.effects?.find(e => e.kind === 'pump');
    if (prevPump) {
      parts.push({ effects: [{ kind: 'condition', test: 'creature-died', skip: 1 }, { kind: 'pump', bind: prevPump.bind, power: Number(instead[1]) - Number(prevPump.power || 0), toughness: Number(instead[2]) - Number(prevPump.toughness || 0), expires: 'cleanup' }], requirements: [], unsupported: [] });
      continue;
    }
    // Archon of Cruelty: "target opponent sacrifices a creature …, discards a card, and loses 3 life." — one subject, several instructions.
    const list = clause.match(/^(Target opponent|Target player|Each opponent|Each player) ([a-z]+s .+?), ([a-z]+s .+?),? and ([a-z]+s .+)$/i);
    if (list) {
      const pieces = [list[2], list[3], list[4]].map(x => compileSingleClause(`${list[1]} ${x.replace(/\.$/, '')}.`, { sourceName }));
      if (pieces.every(x => !x.unsupported.length && x.effects.length)) {
        const out = { effects: [], requirements: [], unsupported: [] };
        let shared = null;
        pieces.forEach((x, i) => {
          const json = JSON.stringify(x).replace(/"(target|grave|player|discardCards|cards|number|color)(\d+)"/g, (_, k, n) => `"${k}${Number(n) + 20 * (i + 1)}"`);
          const y = JSON.parse(json);
          const preq = y.requirements.find(r => r.kind === 'player');
          if (preq && !shared) shared = preq.bind;
          const swap = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, preq && v === preq.bind ? shared : v]));
          out.effects.push(...y.effects.map(swap));
          out.requirements.push(...y.requirements.filter(r => !(preq && r === preq && preq.bind !== shared)).map(swap));
        });
        parts.push(out);
        continue;
      }
    }
    // "Each player draws a card, then discards a card." — the second instruction keeps the first one's subject.
    const carried = clause.match(/^(Each player|Each opponent|You|Target player|Target opponent) (draws?|discards?|mills?) ([^,]+?),? then (draws?|discards?|mills?|loses?|gains?) (.+)$/i);
    if (carried) {
      const a = compileSingleClause(`${carried[1]} ${carried[2]} ${carried[3]}.`, { sourceName }), b0 = compileSingleClause(`${carried[1]} ${carried[4]} ${carried[5]}`, { sourceName });
      // "Target player draws three cards, then discards three cards": the same player both times.
      const pa = a.requirements.find(r => r.kind === 'player'), pb = b0.requirements.find(r => r.kind === 'player');
      let b = b0;
      if (pa && pb) {
        let json = JSON.stringify(b0).split(`"${pb.bind}"`).join(`"${pa.bind}"`);
        for (const r of b0.requirements) if (r !== pb) json = json.split(`"${r.bind}"`).join(`"${r.bind}_b"`);
        b = JSON.parse(json); b.requirements = b.requirements.filter(r => !(r.kind === 'player' && r.bind === pa.bind));
      }
      if (!a.unsupported.length && !b.unsupported.length && a.effects.length && b.effects.length) { parts.push(mergeCompiled([a, b])); continue; }
    }
    { const x26 = /^this creature deals that much damage to that creature\.?$/i.test(String(clause).trim()) ? compileB126C(String(clause).trim().replace(/\.$/, ''), 0, sourceName, (t, o) => compileEffectText(t, o)) : null; if (x26) { parts.push({ effects: x26.effects, requirements: x26.requirements, unsupported: [] }); continue; } }   // b126C: Tephraderm (before "that much" is read as X)
    // "that much": the amount from the event that triggered this (life gained, damage dealt).
    if (/\bthat much\b/i.test(clause) && !/\bX\b/.test(clause)) {
      const c = compileSingleClause(clause.replace(/\bthat much\b/gi, 'X'), { sourceName });
      if (!c.unsupported.length && c.effects.length) {
        parts.push({ ...c, effects: c.effects.map(e => (String(e.amount).toUpperCase() === 'X' ? { ...e, amount: { kind: 'binding', bind: 'eventAmount' } } : e)), requirements: c.requirements.filter(r => !(r.kind === 'number' && r.bind === 'X')) });
        continue;
      }
    }
    // "You may pay {4}. If you do, untap this artifact." (Mana Vault, Mentor of the Meek): the controller is asked to pay
    // as it resolves (ops.js); "You may sacrifice another creature. If you do, …": a yes/no choice, then both or neither.
    { const mE = compileMayElseB118B(clause, clauses[clauseIndex + 1], sourceName, `mayDo${parts.length}`); if (mE) { parts.push(mE); skipNextClause = true; continue; } }   // b118B: "You may sacrifice an artifact. If you don't, …"
    const nextDo = clauses[clauses.indexOf(clause) + 1]?.match(/^(?:If|When) you do,?\s*(.+)$/i);
    const lifePay = nextDo && clause.match(/^(?:Then )?you may pay (\d+|one|two|three|four|five) life\.?$/i);
    if (lifePay) {
      const inner = compileEffectText(nextDo[1], { sourceName });
      if (inner.supported) { parts.push({ effects: [{ kind: 'may-pay', cost: '', lifeCost: numberFromText(lifePay[1]) || 0, skip: inner.effects.length }, ...inner.effects], requirements: inner.requirements, unsupported: [] }); skipNextClause = true; continue; }
    }
    const selfPay = nextDo && clause.match(/^(?:Then )?you may pay ((?:\{[^}]+\})+)(?: and (\d+|one|two|three|four) life)?\.?$/i);
    // Energy (build 77): "you may pay {E}{E}{E}" / "you may pay eight {E}". When you do, …" (Guide of Souls, Lightning Runner).
    // The sentences right after that speak of the same thing ("It becomes an Angel …") belong to the payment too.
    const energyWords = nextDo && clause.match(/^(?:Then )?you may pay (\w+) \{E\}\.?$/i);
    if (selfPay || energyWords) {
      const at = clauseIndex + 2, more = [];
      for (let k = at; k < clauses.length && /^(?:It|They|That creature|Then it)\b/.test(clauses[k]) && !/^Then you\b/i.test(clauses[k]); k++) more.push(clauses[k]);
      const all = selfPay ? selfPay[1] : '';
      const energy = energyWords ? numberFromText(energyWords[1]) || 0 : (all.match(/\{E\}/gi) || []).length;
      const cost = all.replace(/\{E\}/gi, '');
      const inner = (energy || selfPay) && compileEffectText([nextDo[1], ...more].join(' '), { sourceName });
      if (inner && inner.supported && (!energyWords || energy)) {
        parts.push({ effects: [{ kind: 'may-pay', cost, lifeCost: numberFromText(selfPay?.[2] || '0') || 0, ...(energy ? { energy } : {}), skip: inner.effects.length }, ...inner.effects], requirements: inner.requirements, unsupported: [] });
        skipNextClause = true;
        if (more.length) skipMore = more.length;
        continue;
      }
    }
    const mayDo = nextDo && !selfPay && clause.match(/^(?:Then )?you may (.+)$/i);
    if (mayDo) {
      const first = compileEffectText(mayDo[1].charAt(0).toUpperCase() + mayDo[1].slice(1), { sourceName });
      const then = compileEffectText(nextDo[1], { sourceName });
      if (first.supported && then.supported) {
        const bind = `mayDo${parts.length}`;
        const req = [{ kind: 'yes-no', bind, label: `${mayDo[1].replace(/\.$/, '')}?` }];
        // A sacrifice that could not be made means "if you do" is false: the rest is skipped.
        const firstFx = first.effects.map(e => (['sacrifice-many', 'discard', 'forage', 'b120B-sacrifice'].includes(e.kind) ? { ...e, requireDone: true } : e));
        const guard = firstFx.some(e => e.requireDone) ? [{ kind: 'condition', test: 'done', skip: then.effects.length }] : [];
        parts.push({ effects: [{ kind: 'condition', test: 'chosen', bind, skip: firstFx.length + guard.length + then.effects.length }, ...firstFx, ...guard, ...then.effects], requirements: [...req, ...first.requirements, ...then.requirements], unsupported: [] });
        skipNextClause = true;
        continue;
      }
    }
    // Batch 4: a mandatory instruction followed by “If you do” is a dependent
    // resolution chain. The first instruction either completes or throws, so
    // reaching the dependent clause proves its condition. Optional/unsupported
    // predecessors remain Guided instead of being guessed.
    const dependent = clause.match(/^If you do(?![a-z'’]),?\s*(.+)$/i);   // not "If you don't control …"
    if (dependent) {
      const previous = parts[parts.length - 1];
      const previousIsSafe = !!previous && previous.unsupported.length === 0 && previous.effects.length > 0 && !previous.effects.some(e => e.optional);
      if (!previousIsSafe) {
        parts.push({ effects: [], requirements: [], unsupported: [clause] });
        continue;
      }
      const dep = compileSingleClause(dependent[1], { sourceName });
      // "…, where X is the number of card types the discarded card has": read as a whole sentence (the amount is worked out as it resolves).
      const whereDep = dep.unsupported.length && /\bwhere X is\b/i.test(dependent[1]) ? compileEffectText(dependent[1], { sourceName }) : null;
      const depPart = whereDep && whereDep.supported && whereDep.effects.length ? { effects: whereDep.effects, requirements: whereDep.requirements, unsupported: [] } : dep;
      // b123A: a mandatory filtered sacrifice that could not be made (requireDone) means "If you do" is false.
      if (previous.effects.some(e => e.kind === 'sacrifice-many' && e.requireDone) && depPart.effects.length && !depPart.unsupported.length) depPart.effects = [{ kind: 'condition', test: 'done', skip: depPart.effects.length }, ...depPart.effects];
      parts.push(depPart);
      continue;
    }
    // "Its controller may search their library for a basic land card, put it onto the battlefield tapped, then
    // shuffle." (Path to Exile, Assassin's Trophy): the game asks that player as the spell resolves (ops.js).
    // Conditions: "If you control a creature with power 4 or greater, draw a card." "Metalcraft — If you control three
    // or more artifacts, …" "if this artifact is tapped, it deals 1 damage to you." Checked as it resolves.
    const cond = clause.match(/^(?:[A-Z][a-z]+(?: [a-z]+)? — )?If (you control (another|a|an|no|one or more|two or more|three or more|four or more|five or more|six or more|seven or more|eight or more|nine or more|ten or more|thirteen or more|twenty or more) (.+?)|this (?:artifact|creature|permanent|land) is (?:un)?tapped|it'?s not your turn|it'?s your turn|you control your commander|a creature died this turn),\s*(.+)$/i);
    const genericIf = !/^If you do\b/i.test(clause) && (clause.match(/^if ((?:it'?s|it is|that creature is) an? [A-Z][a-z]+(?:, [A-Z][a-z]+)*,? or [A-Z][a-z]+), (.+)$/i) || clause.match(/^(?:[A-Z][a-z]+(?: [a-z]+)? — )?if (.+?), (.+)$/i));   // b130B: "If that creature is a Bird, Frog, or Rat, …" keeps its list
    const genericCond0 = genericIf && !/\bwould\b|\binstead\b/i.test(clause) && parseCondition(genericIf[1]);
    const genericCond = genericCond0 && (!cond || genericCond0.test !== 'control') ? genericCond0 : null;
    if (genericCond) {
      let bodyText = genericIf[2].charAt(0).toUpperCase() + genericIf[2].slice(1);
      // "If there are three or more landmark counters on it, remove those counters and transform it." (batch 1): those = every counter of the kind the condition counted.
      { const rm = genericCond.counter && genericCond.counter !== '*' && !genericCond.bind && /^(?:source-counter-count|b113-src-counters)$/.test(genericCond.test) && bodyText.match(/^Remove (?:those counters|them all|all of them)(?:,| and) (.+)$/i);
        if (rm) bodyText = `Remove all ${genericCond.counter} counters from this permanent. ${rm[1].replace(/,? and /, '. ').replace(/(^|\. )([a-z])/g, (x, a, b) => a + b.toUpperCase())}`.replace(/([^.])$/, '$1.'); }
      // "If it's a Spirit, put a +1/+1 counter on it." — "it" is the creature targeted earlier.
      const bridgedBody = (genericCond.test === 'it-is' || (genericCond.test === 'b113-ref-is' && genericCond.bind === 'lastTarget' && !genericCond.that)) && bridgePronoun(bodyText, parts, sourceName);   // b130B: Turtle Van "If that creature is a Mutant, …, double the counters on it": it = the earlier target
      let body = bridgedBody && !bridgedBody.unsupported.length ? { ...bridgedBody, supported: true } : compileEffectText(bodyText, { sourceName });
      // Batch 1 (Phase 14): "If you've completed a dungeon, that creature also gets +5/+0 …" — "it" / "that creature" is the earlier target.
      if (!body.supported && /^(?:It|That creature|That permanent) /i.test(bodyText)) { const br = bridgePronoun(bodyText.replace(/^((?:It|That creature|That permanent) )also /i, '$1').replace(/ an additional /i, ' '), parts, sourceName); if (br && !br.unsupported.length) body = { ...br, supported: true }; }
      // Sawblade Skinripper: "that much" is what the condition counted, not the amount of the event that triggered it.
      if (genericCond.thatMuch) for (const e of body.effects || []) if (e.amount?.kind === 'binding' && e.amount.bind === 'eventAmount') e.amount = genericCond.thatMuch;
      if (body.supported) { parts.push({ effects: [{ kind: 'condition', ...genericCond, skip: body.effects.length }, ...body.effects], requirements: body.requirements, unsupported: [], cond: genericCond }); continue; }
    }
    if (cond && !/^If you do\b/i.test(clause)) {
      const inner = compileSingleClause(cond[4].replace(/^it deals/i, 'This deals'), { sourceName });
      const innerAlt = !inner.unsupported.length ? inner : bridgePronoun(`${cond[4].charAt(0).toUpperCase()}${cond[4].slice(1)}`, parts, sourceName) || compileEffectText(cond[4], { sourceName });
      const counts = { a: 1, an: 1, no: 0, 'one or more': 1, 'two or more': 2, 'three or more': 3, 'four or more': 4, 'five or more': 5, 'six or more': 6, 'seven or more': 7, 'eight or more': 8, 'nine or more': 9, 'ten or more': 10, 'twenty or more': 20, 'thirteen or more': 13 };
      const test = cond[2] ? { test: 'control', subject: (/^another$/i.test(cond[2]) ? `another ${cond[3]}` : `a ${cond[3]}`).replace(/^a (an?) /i, 'a '), min: counts[cond[2].toLowerCase()], ...(/^no$/i.test(cond[2]) ? { none: true } : {}) } : /untapped/i.test(cond[1]) ? { test: 'source-untapped' } : /tapped/i.test(cond[1]) ? { test: 'source-tapped' } : /commander/i.test(cond[1]) ? { test: 'control-commander' } : /died/i.test(cond[1]) ? { test: 'creature-died' } : /not your turn/i.test(cond[1]) ? { test: 'not-your-turn' } : { test: 'your-turn' };
      if (test.test !== 'control' || parseSubject(test.subject.replace(/^a /, ''), null)) {
        if (test.test === 'control') test.subject = test.subject.replace(/^a /, '').replace(/(?<!plain)s$/i, '');
        if (!innerAlt.unsupported.length && innerAlt.effects.length) {
          parts.push({ effects: [{ kind: 'condition', ...test, skip: innerAlt.effects.length }, ...innerAlt.effects], requirements: innerAlt.requirements, unsupported: [], cond: test });   // cond: for a following "Otherwise, …" (Unholy Annex)
          continue;
        }
      }
    }
    // Force of Negation: "If that spell is countered this way, exile it instead of putting it into its owner's graveyard."
    // Delay: "If the spell is countered this way, exile it with three time counters on it instead of …" (then "it gains suspend").
    const fon = clause.match(/^If (?:that|the) spell is countered this way, exile it( with (\w+) time counters? on it)? instead of putting it into its owner'?s graveyard\.?$/i);
    if (fon && (!fon[1] || numberFromText(fon[2]))) {
      const cs = [...parts].reverse().flatMap(p => p.effects).find(e => e.kind === 'counter-spell');
      if (cs) { cs.exile = true; if (fon[1]) cs.time = numberFromText(fon[2]); continue; }
    }
    { const x9 = compileCtxB119A(clause, parts, parts.flatMap(p => p.effects).filter(e => e.kind === 'draw' && typeof e.amount === 'number' && (e.scope || 'you') === 'you').reduce((n, e) => n + e.amount, 0)); if (x9) { parts.push(x9); continue; } }   // b119A: "put a card from your hand on the bottom of your library"
    // Growth Spiral: "You may put a land card from your hand onto the battlefield." (the card just drawn counts too)
    if (/^You may put a land card from your hand onto the battlefield\.?$/i.test(clause)) {
      const drawn = parts.flatMap(p => p.effects).filter(e => e.kind === 'draw' && typeof e.amount === 'number' && (e.scope || 'you') === 'you').reduce((n, e) => n + e.amount, 0);
      const bind = `handLand${parts.length}`;
      parts.push({ effects: [{ kind: 'hand-to-battlefield', bind, optionalTarget: true }], requirements: [{ kind: 'hand-card', bind, filter: 'land', plusDraw: drawn, label: 'a land card to put onto the battlefield' }], unsupported: [] });
      continue;
    }
    // Brainstorm: "Draw three cards, then put two cards from your hand on top of your library in any order."
    const storm = clause.match(/^Draw (a|one|two|three|four|\d+) cards?,? then put (one|two|three|a|\d+) cards? from your hand on top of your library( in any order)?\.?$/i);
    if (storm && (storm[3] || /^(?:one|a|1)$/i.test(storm[2]))) {   // b115B: one card needs no "in any order" (Conch Horn, Survivor of the Unseen)
      const bind = `brainstorm${parts.length}`, draw = /^(?:a|one)$/i.test(storm[1]) ? 1 : numberFromText(storm[1]), put = numberFromText(storm[2]) ?? 1;
      parts.push({ effects: [{ kind: 'draw', scope: 'you', amount: draw }, { kind: 'hand-to-top', bind }], requirements: [{ kind: 'brainstorm', bind, draw, put, label: `put ${put} back` }], unsupported: [] });
      continue;
    }
    // Ponder, Sensei's Divining Top: "Look at the top three cards of your library, then put them back in any order."
    const look = clause.match(/^Look at the top (two|three|four|five|\d+) cards of your library,? then put them back in any order\.?$/i);
    if (look) {
      const bind = `reorder${parts.length}`, amount = numberFromText(look[1]);
      parts.push({ effects: [{ kind: 'scry', scope: 'you', amount, bind }], requirements: [{ kind: 'scry', bind, amount, reorderOnly: true, label: `top ${look[1]} cards` }], unsupported: [] });
      continue;
    }
    if (/^You may shuffle(?: your library)?\.?$/i.test(clause)) {
      const bind = `mayShuffle${parts.length}`;
      parts.push({ effects: [{ kind: 'shuffle', optional: true, optionalBind: bind, label: 'Shuffle' }], requirements: [{ kind: 'yes-no', bind, label: 'Shuffle your library?' }], unsupported: [] });
      continue;
    }
    // Sensei's Divining Top: "Draw a card, then put this artifact on top of its owner's library."
    if (/^Draw a card,? then put (?:this artifact|~|it) on top of its owner'?s library\.?$/i.test(clause)) {
      parts.push({ effects: [{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'source-to-library-top' }], requirements: [], unsupported: [] });
      continue;
    }
    // Wheels: "Each player discards their hand, then draws seven cards." / "… draws cards equal to the greatest number …"
    const wheel = clause.match(/^Each player discards their hand,? then draws (seven|\d+) cards\.?$/i) || clause.match(/^Each player discards their hand,? then draws cards equal to the greatest number of cards a player discarded this way\.?$/i);
    if (wheel) { parts.push({ effects: [{ kind: 'wheel', amount: wheel[1] ? numberFromText(wheel[1]) : 'greatest' }], requirements: [], unsupported: [] }); continue; }
    // Flicker: "Exile target creature you control, then return it to the battlefield under its owner's control."
    const flick = clause.match(/^Exile (another target|target|up to one target|up to one other target) (.+?),? then return (?:it|that card) to the battlefield under (its owner'?s|your) control\.?$/i);
    if (flick) {
      const bind = `target${parts.reduce((n, p) => n + (p.requirements || []).length, 0) + 50}`;
      parts.push({ effects: [{ kind: 'flicker', bind, yours: /your/i.test(flick[3]), optionalTarget: /up to/i.test(flick[1]) }], requirements: [{ kind: 'target', bind, scope: `target ${flick[2].toLowerCase()}`, label: `${flick[1]} ${flick[2]}`.toLowerCase(), optional: /up to/i.test(flick[1]), notSource: /another|other/i.test(flick[1]) }], unsupported: [] });
      continue;
    }
    // Chaos Warp
    const warp = clause.match(/^The owner of (target permanent) shuffles it into their library,? then reveals the top card of their library\.?$/i);
    if (warp && /^If it'?s a permanent card, they put it onto the battlefield\.?$/i.test(clauses[clauses.indexOf(clause) + 1] || '')) {
      parts.push({ effects: [{ kind: 'chaos-warp', bind: 'target70' }], requirements: [{ kind: 'target', bind: 'target70', scope: 'target permanent', label: 'target permanent' }], unsupported: [] });
      skipNextClause = true;
      continue;
    }
    // "up to one target …": the same instruction, and choosing nothing is allowed.
    if (/\bup to one target\b/i.test(clause) && !/counters? on up to one/i.test(clause) && !/ deals? \w+ damage to target [^,]+? and \w+ damage to up to one target\b/i.test(clause) && !(/ gets [+-][\dX]+\/[+-][\dX]+ until end of turn and up to one target\b/i.test(clause) && (clause.match(/\btarget\b/gi) || []).length > (clause.match(/\bup to one (?:other )?target\b/gi) || []).length)) {   // (not when another target in the sentence is not optional)
      const c = compileSingleClause(clause.replace(/\bup to one target\b/i, 'target'), { sourceName });
      if (!c.unsupported.length && c.effects.length) {
        const binds = new Set(c.requirements.filter(r => r.kind === 'target').map(r => r.bind));
        parts.push({ effects: c.effects.map(e => (binds.has(e.bind) ? { ...e, optionalTarget: true } : e)), requirements: c.requirements.map(r => (binds.has(r.bind) ? { ...r, optional: true } : r)), unsupported: [] });
        continue;
      }
    }
    // "draw a card unless that player pays {1}" (Rhystic Study), "… pays {X}, where X is this creature's power" (Esper Sentinel)
    const unless = clause.match(/^(.+?),? unless (?:that player|its controller|they) pays? \{(\d+|X)\}(?:, where X is (?:this creature'?s|~'?s|its) power)?\.?$/i);
    if (unless) {
      const inner = compileSingleClause(unless[1].replace(/^you may /i, ''), { sourceName });
      if (!inner.unsupported.length && inner.effects.length) {
        parts.push({ effects: [{ kind: 'unless-pays', cost: unless[2] === 'X' ? 'X' : `{${unless[2]}}`, xFromPower: unless[2] === 'X', payerBind: 'eventPlayer', skip: inner.effects.length }, ...inner.effects], requirements: inner.requirements, unsupported: [] });
        continue;
      }
    }
    // "that player may pay {2}. If the player doesn't, you create a Treasure token." (Smothering Tithe)
    const mayPay = clause.match(/^(?:that player|they) may pay \{(\d+)\}\.?$/i);
    const ifNot = clauses[clauses.indexOf(clause) + 1]?.match(/^If (?:the player|they|that player) (?:doesn'?t|don'?t|does not|do not),?\s*(.+)$/i);
    if (mayPay && ifNot) {
      const inner = compileSingleClause(ifNot[1].replace(/^you (create|draw|gain|put|return|scry|surveil)\b/i, (_, v) => v.charAt(0).toUpperCase() + v.slice(1)), { sourceName });
      if (!inner.unsupported.length && inner.effects.length) {
        parts.push({ effects: [{ kind: 'unless-pays', cost: `{${mayPay[1]}}`, payerBind: 'eventPlayer', skip: inner.effects.length }, ...inner.effects], requirements: inner.requirements, unsupported: [] });
        skipNextClause = true;
        continue;
      }
    }
    const eachSearch = clause.match(/^Each player (?:may )?searches their library for (?:a|up to one) (basic land card|land card with a basic land type),? (?:and )?puts? (?:it|that card) onto the battlefield( tapped)?,? then shuffles\.?$/i);
    if (eachSearch) {
      parts.push({ effects: [{ kind: 'their-search', each: true, filter: /basic land type/i.test(eachSearch[1]) ? 'basic-type land' : 'basic land', tapped: !!eachSearch[2], optional: true }], requirements: [], unsupported: [] });
      continue;
    }
    const search = clause.match(/^(?:(?:Its|That (?:creature|permanent)'s) controller|That player) may search their library for (?:a|up to one) (basic land card|land card with a basic land type),? (?:and )?put (?:it|that card) onto the battlefield( tapped)?,? then shuffle\.?$/i);
    const searchTarget = search && [...parts].reverse().flatMap(p => p.requirements || []).find(r => r.kind === 'target');
    if (search && searchTarget) {
      parts.push({ effects: [{ kind: 'their-search', bind: searchTarget.bind, filter: /basic land type/i.test(search[1]) ? 'basic-type land' : 'basic land', tapped: !!search[2], optional: true }], requirements: [], unsupported: [] });
      continue;
    }
    if (/^(?:its controller sacrifices it at the beginning of the next end step|you gain life equal to the excess damage dealt (?:to that (?:creature|permanent) )?this way)\.?$/i.test(clause)) {   // b116A: these read what the instruction before did ("it" = the creature it gave something to; the damage it dealt)
      const r = compileB116A(clause, 0, sourceName, parts.flatMap(p => p.effects || []));
      if (r) { parts.push({ effects: r.effects, requirements: [], unsupported: [] }); continue; }
    }
    if (/^sacrifice all [a-z ]+ you control, then create that many /i.test(clause)) { const x6 = compileB126A(clause, parts.flatMap(p => p.requirements || []).length, sourceName, compileEffectText); if (x6) { parts.push({ effects: x6.effects, requirements: x6.requirements, unsupported: [] }); continue; } }   // b126A: before the generic "then" split
    if (/\bthen\b/i.test(clause) && !/^(?:you may )?search your library for (?:a|an) (?:card|basic land card|land card|creature card|artifact card|enchantment card|instant card|sorcery card)(?:, reveal it)?, then shuffle and put (?:that|the) card on top/i.test(clause)) {   // b122B: a tutor to the top is one search (effects-b122B.js)
      const t = compileThenClause(clause, { sourceName });
      if (t) {
        parts.push(t);
        continue;
      }
    }
    // "Its controller creates a 3/3 green Beast creature token." (Beast Within, Swan Song, Pongify): the same
    // instruction, done for whoever controlled the earlier target.
    const theirs = clause.match(/^(?:Its|That (?:creature|permanent|spell|card)'s) controller (?:may )?(creates|draws|draw|gains|loses|mills|discards|scries|surveils|investigates) ?(.*)$/i)   // b120A: "investigates" (Fateful Absence)
      || clause.match(/^(?:That player|Its owner|They) (creates|draws|gains|loses|lose|mills|discards) (.+)$/i);
    const earlier = [...parts].reverse().flatMap(p => p.requirements || []).find(r => r.kind === 'target' || r.kind === 'stack-target');
    // "that player sacrifices a creature of their choice" (Sheoldred, Whispering One): they choose, on their device.
    const theirSac = clause.match(/^That player sacrifices (.+)$/i);
    if (theirSac && !earlier) {
      const c = compileSingleClause(`Target player sacrifices ${theirSac[1]}`, { sourceName });
      const preq = c.requirements.find(r => r.kind === 'player');
      if (!c.unsupported.length && c.effects.length && preq) {
        const swap = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === preq.bind ? 'eventPlayer' : v]));
        parts.push({ effects: c.effects.map(swap), requirements: c.requirements.filter(r => r !== preq).map(swap), unsupported: [] });
        continue;
      }
    }
    if (theirs && !earlier && /^(?:That player|They)\b/i.test(clause)) {
      // In a trigger: "that player" is whoever caused it (Massacre Wurm: "that player loses 2 life").
      const verb = theirs[1].toLowerCase().replace(/s$/, '').replace(/^los$/, 'lose');
      const asYou = compileSingleClause(`You ${verb} ${theirs[2]}`, { sourceName });
      if (!asYou.unsupported.length && asYou.effects.length) {
        parts.push({ effects: asYou.effects.map(e => ({ ...e, forPlayerBind: 'eventPlayer' })), requirements: asYou.requirements, unsupported: [] });
        continue;
      }
    }
    if (theirs && earlier) {
      const verb = theirs[1].toLowerCase().replace(/s$/, '').replace(/^los$/, 'lose');
      const arg = /^\.?$/.test(theirs[2]) ? '' : ` ${theirs[2]}`;   // b120A: "Its controller investigates." has nothing after the verb
      const inner = compileSingleClause(`${verb.charAt(0).toUpperCase()}${verb.slice(1)}${arg}`, { sourceName });
      const asYou = inner.unsupported.length ? compileSingleClause(`You ${verb}${arg}`, { sourceName }) : inner;
      if (!asYou.unsupported.length && asYou.effects.length) {
        const as = `controllerOf${earlier.bind}`;
        parts.forEach(p => { if (p.requirements?.includes(earlier)) p.effects.unshift({ kind: 'remember-controller', bind: earlier.bind, as }); });
        parts.push({ effects: asYou.effects.map(e => ({ ...e, forPlayerBind: as })), requirements: asYou.requirements, unsupported: [] });
        continue;
      }
    }
    { const p8a = compilePriorB118A(clause, parts); if (p8a) { parts.push(p8a); continue; } }   // b118A: "If you cast a spell this way, you may spend mana as though it were mana of any color"
    { const p8 = compilePriorB118B(clause, parts, sourceName, c => bridgePronoun(c, parts, sourceName)); if (p8) { parts.push(p8); continue; } }   // b118B
    { const pA1 = compilePriorB121A(clause, parts); if (pA1) { parts.push(pA1); continue; } }   // b121A: "Its controller can't cast spells this turn.", "Those creatures don't untap …", "That creature is a black Zombie …"
    { const p7 = compilePriorB117A(clause, parts, sourceName); if (p7) { parts.push(p7); continue; } }   // b117A: "Create X tokens, where X is that creature's mana value"
    const bridged = bridgePronoun(clause, parts, sourceName);
    if (bridged) { parts.push(bridged); continue; }
    const single = compileSingleClause(clause, { sourceName });
    if (single.unsupported.length && / and /i.test(clause)) {
      // "You gain 1 life and draw a card." — try the two halves as separate instructions.
      const joined = compileAndClause(clause, { sourceName });
      if (joined) {
        parts.push(joined);
        continue;
      }
    }
    parts.push(single);
  }
  closeDelay();
  for (const d of delays.reverse()) {
    const inner = mergeCompiled(parts.slice(d.from, d.to));
    if (inner.unsupported.length || !inner.effects.length) continue;
    parts.splice(d.from, d.to - d.from, { effects: [{ kind: 'delay', when: d.when, effects: inner.effects, requirements: inner.requirements }], requirements: [], unsupported: [] });
  }
  // Two sentences that each target ("Target creature you control gets +2/+2 … It fights up to one target creature …")
  // are compiled one at a time and may both call their choice "target0": give the later one its own name.
  const usedBinds = new Set();
  parts.forEach((p, i) => {
    const own = [...new Set((p.requirements || []).map(r => r.bind).filter(b => /\d$/.test(String(b || ''))))];
    const clash = own.filter(b => usedBinds.has(b));
    if (clash.length) {
      let json = JSON.stringify({ effects: p.effects, requirements: p.requirements });
      for (const b of clash) json = json.split(`"${b}"`).join(`"${b}_p${i}"`);
      Object.assign(p, JSON.parse(json));
    }
    for (const r of p.requirements || []) if (r.bind) usedBinds.add(r.bind);
  });
  const merged = mergeCompiled(parts);
  // "Untap those creatures." after "Creatures you control get +1/+1 …" (Jeskai Ascendancy): untap that same group.
  for (const x of merged.effects.filter(e => e.kind === 'untap-those')) {
    const before = merged.effects.slice(0, merged.effects.indexOf(x)).reverse().find(e => ['pump-each', 'counter-each', 'grant-keyword-each'].includes(e.kind));
    if (before) Object.assign(x, { kind: 'untap-each', scope: before.scope || 'you', filter: before.filter || 'creature' });
  }
  // "If that spell would be put into your graveyard, exile it instead.": on the cast just before it.
  for (const x of [...merged.effects].filter(e => e.kind === 'exile-instead-flag')) {
    const at = merged.effects.indexOf(x);
    const cast = merged.effects.slice(0, at).reverse().find(e => e.kind === 'cast-from-graveyard');
    if (cast) { cast.exileInstead = true; merged.effects.splice(at, 1); }
    else merged.unsupported.push('If that spell would be put into your graveyard, exile it instead.');
  }
  // "You may choose new targets for the copy.": the copy asks its controller as it resolves.
  for (const x of [...merged.effects].filter(e => e.kind === 'retarget-flag')) {
    const at = merged.effects.indexOf(x);
    for (const e of merged.effects.slice(0, at)) { if (e.kind === 'copy-stack' || e.kind === 'b116A-copy-commander') e.retarget = true; if (e.kind === 'delay') for (const x of e.effects || []) if (x.kind === 'copy-stack') x.retarget = true; }   // also the copy a delayed trigger will make
    merged.effects.splice(at, 1);
  }
  // "If that creature would die this turn, exile it instead": it must be in place before the damage is dealt.
  for (const x of [...merged.effects].filter(e => e.kind === 'exile-if-dies')) {
    const at = merged.effects.indexOf(x);
    const dmg = merged.effects.slice(0, at).filter(e => ['damage', 'damage-each', 'fight', 'damage-from-selected-creature', 'pump'].includes(e.kind));
    if (x.bind === '__damaged' || (dmg.length && x.bind === 'lastTarget')) { for (const e of dmg) e.exileIfDies = true; merged.effects.splice(at, 1); }
  }
  // "Sacrifice it", "… dealt to and dealt by that creature": the last thing targeted.
  const lastTarget = [...merged.requirements].reverse().find(r => r.kind === 'target');
  if (lastTarget) for (const e of merged.effects) if (e.bind === 'lastTarget') e.bind = lastTarget.bind;
  // Nothing targeted: "it" is the card the trigger is about ("When this land enters, sacrifice it.").
  if (!lastTarget) for (const e of merged.effects) if (e.bind === 'lastTarget' && e.kind === 'sacrifice') e.bind = 'eventCard';
  // Build 102: "Create a 0/0 Fractal token. Put X +1/+1 counters on it." / "Manifest the top card …, then put X counters on
  // it": "it" is the permanent just made, not this card. "Choose target creature. … that creature": the chosen target.
  {
    const made = merged.effects.findIndex(e => e.kind === 'create-token' || e.kind === 'b122B-token' || e.kind === 'manifest' || e.kind === 'amass' || e.kind === 'incubate' || (e.kind === 'return-from-graveyard' && e.to === 'battlefield'));   // "Return target creature card from your graveyard to the battlefield. It gains haste": it = the returned card
    const creatureTargets = merged.requirements.filter(r => r.kind === 'target' && !/^target (?:player|opponent)$/i.test(r.scope || ''));
    merged.effects.forEach((e, at) => {
      if (e.bind !== 'eventCard' && e.bind !== 'thatCard') return;
      if (/^Choose target\b/i.test(raw) && creatureTargets.length === 1) e.bind = creatureTargets[0].bind;
      // Phase 14: "Untap target attacking creature … Gain control of that creature" (Disharmony): "that creature" after the only
      // target an earlier instruction acted on is that target.
      // (bind-less effects are handled below)
      else if (e.kind === 'tap' && at > 0 && merged.effects[at - 1].kind === 'skip-untap' && merged.effects[at - 1].bind === 'sourceId') e.bind = 'sourceId';   // b115B: Homarid Warrior "… doesn't untap during your next untap step. Tap it."
      else if (e.kind === 'remove-from-combat' && e.bind === 'eventCard' && at > 0 && merged.effects[at - 1].bind === '__attached') e.bind = '__attached';   // "tap enchanted creature and remove it from combat"
      else if (e.bind === 'thatCard' && creatureTargets.length === 1 && merged.effects.slice(0, at).some(x => x.bind === creatureTargets[0].bind) && /\bthat creature\b/i.test(raw)) e.bind = creatureTargets[0].bind;
      else if (made >= 0 && made < at && !creatureTargets.length && /^(?:counter|pump|grant-keyword|animate|combat-restriction|attach|tap|untap)$/.test(e.kind)) e.bind = '__lastMade';
      else if (e.kind === 'counter' && e.bind === 'eventCard' && !creatureTargets.length && merged.effects.slice(0, at).some(x => x.kind === 'animate' && x.bind === 'sourceId')) e.bind = 'sourceId';   // "This Vehicle becomes an artifact creature. Put a +1/+1 counter on it …"
    });
  }
  // Phase 14: "Target player gains 4 life, then gains 4 life for each …" (Life Burst): the second gain has the same player.
  if (/^target player gains \d+ life, then gains /i.test(raw)) merged.effects.forEach((e, at) => { if (e.kind === 'life' && !e.bind && e.scope === 'you') { const prev = merged.effects.slice(0, at).reverse().find(x => x.kind === 'life' && x.bind); if (prev) e.bind = prev.bind; } });
  // Build 101: "That land becomes a 0/0 Elemental creature …", "It can't block this turn." read for a pronoun
  // (effects-b101.js). With a target earlier in the ability the pronoun is that target; with none it is the trigger's
  // card, but only when nothing earlier in the ability could have made or moved another card "it" might mean.
  {
    const PLAIN = new Set(['damage', 'damage-each', 'life', 'draw', 'pump', 'pump-each', 'counter', 'counter-each', 'grant-keyword', 'grant-keyword-each', 'tap', 'untap', 'condition', 'combat-restriction', 'discard', 'mill', 'scry', 'surveil', 'set-x', 'player-counter', 'add-mana', 'remember-controller', 'animate', 'b101-discard-random', 'unless-pays', 'may-pay', 'move-zone']);
    merged.effects.forEach((e, at) => {
      for (const key of ['bind', 'sourceBind']) {
        if (e[key] !== 'b101It' && e[key] !== 'b101That') continue;
        // The earlier target: not one this same instruction names for itself ("It deals damage equal to its power to target creature …").
        const own = new Set(Object.entries(e).filter(([k]) => k !== key).map(([, v]) => v));
        const earlierTarget = [...merged.requirements].reverse().find(r => r.kind === 'target' && !own.has(r.bind) && !/^target (?:player|opponent)$/i.test(r.scope || ''));
        if (earlierTarget) e[key] = earlierTarget.bind;
        else if (COMPILE_DEPTH > 1) continue;   // a sentence read inside a larger one: the outer reading settles it
        else if (merged.effects.slice(0, at).every(x => PLAIN.has(x.kind))) e[key] = e[key] === 'b101It' ? 'eventCard' : 'thatCard';
        else if (!merged.unsupported.includes(raw)) merged.unsupported.push(raw);
      }
    });
    // A delayed "return it … at end of combat" after a target: "it" is that target.
    for (const e of merged.effects) if (e.kind === 'delay' && e.b101Pronoun && lastTarget) for (const x of e.effects) if (x.bind === 'eventCard' || x.bind === 'thatCard') x.bind = lastTarget.bind;
    if (COMPILE_DEPTH <= 1 && /"b101(?:It|That)"/.test(JSON.stringify(merged.effects)) && !merged.unsupported.includes(raw)) merged.unsupported.push(raw);   // inside a delayed or nested instruction
  }
  // "Target player discards two cards. Otherwise, that player discards a card.": "that player" is the targeted player.
  const targetedPlayer = merged.requirements.find(r => r.kind === 'player');
  if (targetedPlayer) for (const e of merged.effects) if (e.forPlayerBind === 'eventPlayer' && e.kind === 'discard' && e.cardsBind) {
    delete e.forPlayerBind; e.bind = targetedPlayer.bind;
    const r = merged.requirements.find(q => q.bind === e.cardsBind);
    if (r) { r.playerBind = targetedPlayer.bind; r.scope = 'target'; }
  }
  // Build 110: "Target opponent discards a card at random. … that player discards two cards at random instead."
  if (targetedPlayer) for (const e of merged.effects) if (e.forPlayerBind === 'eventPlayer' && e.kind === 'b101-discard-random') e.forPlayerBind = targetedPlayer.bind;
  // "Target player discards a card. This creature deals damage to that player equal to …": "that player" is the targeted player, not the trigger's.
  if (targetedPlayer && /\btarget (?:player|opponent)\b[^.]*\.[^.]*\bto that player\b/i.test(raw)) for (const e of merged.effects) if (e.kind === 'damage' && e.bind === 'eventPlayer') e.bind = targetedPlayer.bind;
  // "Exile target creature card …, then create X tokens, where X is the exiled card's toughness": X is read after the card has moved.
  for (let i = 0; i < merged.effects.length - 1; i++) {
    const e = merged.effects[i];
    if (e.kind === 'set-x' && e.amount?.kind === 'b101-last-moved-stat' && merged.effects[i + 1].kind === 'move-zone') { merged.effects.splice(i, 2, merged.effects[i + 1], e); i++; }
  }
  const lastStack = [...merged.requirements].reverse().find(r => r.kind === 'stack-target');
  for (const e of merged.effects) if (e.amount?.stackBind === 'lastStack' && lastStack) e.amount = { ...e.amount, stackBind: lastStack.bind };
  const firstTarget = merged.requirements.find(r => r.kind === 'target');
  const secondTarget = merged.requirements.filter(r => r.kind === 'target')[1];
  for (const e of merged.effects) if (e.targetBind === 'secondTarget') { if (secondTarget) e.targetBind = e.bind = secondTarget.bind; else merged.unsupported.push('Then those creatures fight each other.'); }
  for (const e of merged.effects) if (e.sourceBind === 'firstTarget') e.sourceBind = firstTarget && firstTarget.bind !== e.targetBind ? firstTarget.bind : 'sourceId';
  // "Draw two cards, then discard a card": the discard is chosen as the spell resolves, before the draw is
  // carried out, so the choice also shows the cards about to be drawn (the top of the library).
  // "Mill three cards, then return a creature card from your graveyard …": the milled cards can be chosen.
  let milled = 0;
  for (const e of merged.effects) {
    if (e.kind === 'mill' && typeof e.amount === 'number' && (e.scope || 'you') === 'you' && !e.bind) milled += e.amount;
    if ((e.kind === 'graveyard-to-hand-many' || e.kind === 'graveyard-to-battlefield-many') && milled) { const r = merged.requirements.find(q => q.bind === e.bind); if (r) r.plusMill = milled; }
  }
  if (surveilBeforeB125A(merged.effects) && !merged.unsupported.includes(raw)) merged.unsupported.push(raw);   // b125A: a surveil before the graveyard choice
  const drawn = {};
  let xFrom = null;
  for (const e of merged.effects) {
    if (e.kind === 'set-x' && e.amount?.kind === 'binding') xFrom = e.amount.bind;
    // "Draw cards equal to the sacrificed creature's power, then discard three cards": the count is known before resolving.
    if (e.kind === 'draw' && e.amount === 'X' && xFrom && !e.bind) {
      const after = merged.effects.slice(merged.effects.indexOf(e) + 1).find(x => x.kind === 'discard' && x.cardsBind);
      const req = after && merged.requirements.find(r => r.bind === after.cardsBind);
      if (req) req.plusDrawBind = xFrom;
    }
    // "Draw cards equal to the greatest toughness …, then put any number of creature cards from your hand onto the battlefield."
    if (e.kind === 'draw' && e.amount && typeof e.amount === 'object' && !e.bind) for (const x of merged.effects.slice(merged.effects.indexOf(e) + 1).filter(x => x.kind === 'hand-to-battlefield-any')) { const r = merged.requirements.find(q => q.bind === x.bind); if (r && !r.plusDraw) r.plusDrawAmount = e.amount; }
    if (e.kind === 'draw' && typeof e.amount === 'number') { const k = e.bind ? `bind:${e.bind}` : (e.scope || 'you'); drawn[k] = (drawn[k] || 0) + e.amount; }
    const dk = e.bind ? `bind:${e.bind}` : (e.scope || 'you');
    if (e.kind === 'discard' && e.cardsBind && drawn[dk]) {
      const req = merged.requirements.find(r => r.bind === e.cardsBind);
      if (req) req.plusDraw = drawn[dk];
    }
  }
  // X must be chosen unless a caller already binds it from an X cost.
  if ((merged.effects.some(e => JSON.stringify(e).includes('"X"')) || merged.requirements.some(r => r.max === 'X' || r.min === 'X' || r.total === 'X')) && !merged.effects.some(e => e.kind === 'set-x' || e.kind === 'b101-per-player') && !merged.requirements.some(r => r.kind === 'number' && r.bind === 'X'))
    // batch 66 review: not when every X is counted by an amountExpr ("look at the top X cards, where X is …": Worldly Counsel asked a needless "Choose X").
    if (!([...merged.effects, ...merged.requirements].filter(e => JSON.stringify(e).includes('"X"')).every(e => e.amountExpr)))
      merged.requirements.unshift({ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 });
  // A target description that swallowed the rest of the sentence ("target player, where X is …", "target creature
  // equal to …") was not understood: the player resolves it, rather than the game asking for a made-up X.
  for (const r of merged.requirements) if (SWALLOWED.test(`${r.scope || ''} ${r.filter || ''}`) && !merged.unsupported.includes(raw)) merged.unsupported.push(raw);
  if (/where x is/i.test(JSON.stringify(merged.effects)) && !merged.unsupported.includes(raw)) merged.unsupported.push(raw);
  if (lateSacrificeB211A(merged.effects) && !merged.unsupported.includes(raw)) merged.unsupported.push(raw);   // b115X: b211A
  if (allowGuidedFallback && merged.unsupported.length) {
    for (const u of merged.unsupported)
      merged.effects.push({ kind: 'manual', text: u });
  }
  return { supported: merged.unsupported.length === 0 && merged.effects.length > 0, effects: merged.effects, requirements: merged.requirements, unsupported: merged.unsupported, raw, guidedFallbackAvailable: merged.unsupported.length > 0 };
}
export function supportForEffectText(text) { const c = compileEffectText(text); return { supported: c.supported, unsupported: c.unsupported, effectKinds: [...new Set(c.effects.map(e => e.kind))], requirements: c.requirements, guidedFallbackAvailable: c.guidedFallbackAvailable }; }

// Helpers for effects-catalog.js (read when its functions run, never at load time).
export const catalogHelpers = { parseCondition: t => parseCondition(t), conditionHolds: (...a) => conditionHolds(...a) /* b115X: b211A */, cardMatchesFilter: (...a) => cardMatchesFilter(...a), setTapped, compileEffectText: (...a) => compileEffectText(...a), faceDown: () => faceDownDefinitionLazy(), compileSingleClause, KEYWORD_LIST, filterFromNoun, countExprFromPhrase, targetRequirement, playerRequirement, scopeFromSubject, emit, resolveBoundId, addCounter, targetPlayers, applyEffectsUnsafe, shuffle: a => { for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [a[j], a[k]] = [a[k], a[j]]; } return a; } };
