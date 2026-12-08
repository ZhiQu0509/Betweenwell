(function(root){
'use strict';
// Patient wording is recognized here; this vocabulary does not assign a cause,
// a CTCAE grade, a treatment, or a medicine schedule.
const symptoms={};
function symptom(id,name,pattern,example,source='proLibrary',extra={}){
 symptoms[id]={name,pattern,example,source,info:'Keep a note of when this changed and how it affected your usual activities. Your own words remain in the record.',...extra};
}
symptom('vomiting','Vomiting',/\b(?:vomit\w*|threw up|throwing up|being sick|puk(?:e|ed|ing))\b|呕吐|(?<!想)(?<!要)吐(?:了|过|\s*[\d零一二两三四五六七八九十]+\s*次)/,'Could you keep a drink down between episodes?','nausea',{countUnit:'episodes'});
symptom('nausea','Nausea',/\b(?:nause\w*|queasy|felt sick|feel sick|feeling sick|sick to my stomach|upset stomach)\b|恶心|想吐|反胃/,'Could you finish a usual meal, or did the sick feeling interrupt eating?','nausea');
symptom('fatigue','Tiredness',/\b(?:tired\w*|fatigue\w*|exhaust\w*|worn out|low energy|no energy|drained)\b|疲劳|疲倦|乏力|很累|太累|更累|没力气|没有力气/,'Did washing, preparing food, or walking around home take more effort?','fatigue');
symptom('numbness','Numbness or tingling',/\b(?:numb\w*|tingl\w*|neuropathy|pins and needles)\b|麻木|发麻|手麻|脚麻/,'Was getting dressed, holding a phone, or opening a container harder?','neuropathy');
symptom('diarrhea','Diarrhea',/\b(?:diarrh\w*|loose stools?|watery stools?|the runs)\b|腹泻|拉肚子|稀便/,'Did loose stools interrupt a meal, sleep, or going outside?','diarrhea',{countUnit:'loose stools'});
symptom('constipation','Constipation',/\bconstipat\w*\b|\b(?:hard to|cannot|can't|unable to) (?:poop|pass (?:a )?stool|have a bowel movement)\b|便秘|拉不出来|排便困难/,'Was passing a stool harder than it usually is for you?','constipation');
symptom('mouth','Mouth or throat soreness',/\b(?:mouth sores?|sore mouth|mouth pain|mucositis|mouth ulcers?|sore throat|throat sores?)\b|口腔溃疡|口疮|嘴疼|喉咙痛|咽喉痛/,'Did soreness change which food you could eat?','mouth');
symptom('skin','Rash or skin discomfort',/\b(?:rash(?:es)?|skin (?:redness|pain|discomfort|peeling|burn(?:s|ing)?|blister(?:s|ing)?|soreness|tenderness)|(?:red|sore|tender|raw|burn(?:ed|t)|peeling|blistered|blistering) skin|skin\b[^.,;!?]{0,30}?\b(?:red|sore|tender|raw|burn(?:ed|t|ing)|peeling|blistered|blistering|painful)|skin reaction|radiation burn|sunburn(?:ed)?|peeling|blisters?)\b|皮疹|皮肤发红|皮肤疼|皮肤痛|皮肤脱皮/,'Did clothing rubbing the area make dressing or resting uncomfortable?','radiation');
symptom('handFoot','Sore hands or feet',/\bhand[- ](?:and[- ])?foot\b|\b(?:palms|soles)\b.{0,25}\b(?:sore|pain|red|peel|blister)\b|\b(?:sore|painful|red|peeling) (?:palms|soles)\b|\b(?:hands?|feet|foot|palms?|soles?)\b.{0,25}\b(?:red|redness|swollen|swelling|sore|tender|peel(?:ing)?|blister(?:s|ing)?|burning|cracked)\b|\b(?:red|swollen|sore|tender|peeling|blistered|burning|cracked) (?:hands?|feet|foot)\b|手足|手掌.{0,8}(?:疼|痛|红|脱皮)|脚底.{0,8}(?:疼|痛|红|脱皮)/,'Did holding an object, wearing shoes, or walking become uncomfortable?','capecitabine');
symptom('pain','Pain or discomfort',/\b(?:pain\w*|sore\w*|hurt\w*|aching|aches?)\b|疼痛|很疼|酸痛/,'Did discomfort interrupt a meal, movement, or sleep?','pain');
symptom('breathlessness','Breathing difficulty',/\b(?:short(?:ness)? of breath|breathless\w*|trouble breathing|difficulty breathing|can't breathe|cannot breathe|can't catch my breath|out of breath)\b|呼吸困难|喘不过气|气短/,'Was breathing harder while resting, speaking, or doing something usual?','breathing');
symptom('bleeding','Bleeding or unusual bruising',/\b(?:bleed\w*|blood in (?:my )?(?:vomit|stool)|vomit(?:ed|ing)? blood|bloody (?:vomit|stool)|unusual bruis\w*)\b|吐血|便血|出血|异常淤青/,'Where did you notice blood or unusual bruising?','bleeding');
symptom('headache','Headache',/\bhead[- ]?aches?\b|\b(?:my )?head (?:is |was |feels? )?(?:really |very |still )?(?:hurt\w*|ach\w*|pounding|throbbing)\b|头痛|头疼|脑袋疼/,'Did reading, using a screen, eating, or resting become harder?','proLibrary',{askSeverityFirst:true,painSite:true});
symptom('dizziness','Dizziness or lightheadedness',/\b(?:dizz\w*|light[- ]?headed\w*|vertigo)\b|\b(?:room|world) (?:is |was )?spinning\b|头晕|眩晕|天旋地转/,'Did you need to sit down or get help during a usual activity?');
symptom('fever','Fever or feeling feverish',/\bfever(?:ish)?\b|\bhigh temperature\b|发烧|发热/,'If you measured your temperature, record the number and whether it was °C or °F.','fever');
symptom('chills','Chills or shivering',/\b(?:chills?|shiver(?:ing|ed)?)\b|寒战|发冷|打寒颤/,'Did chills interrupt resting, eating, or sleep?');
symptom('cough','Cough',/\bcough(?:ing|ed|s)?\b|咳嗽|干咳/,'Did coughing interrupt talking, eating, or sleep?');
symptom('wheezing','Wheezing',/\bwheez\w*\b|喘鸣|呼吸有哨音/,'Did noisy breathing make a usual activity harder?');
symptom('chestPain','Chest pain or tightness',/\bchest (?:pain|tightness|pressure|hurts?|ache)\b|\b(?:pain|pressure|tightness) in (?:my |the )?chest\b|胸痛|胸口疼|胸闷/,'What were you doing when the chest discomfort began?','pain',{askSeverityFirst:true,painSite:true});
symptom('palpitations','Racing or pounding heartbeat',/\bpalpitat\w*\b|\bheart (?:is |was |feels? )?(?:racing|pounding|fluttering)\b|\bracing heart\b|心悸|心慌|心跳很快/,'Did the heartbeat change interrupt what you were doing?');
symptom('abdominalPain','Stomach or abdominal pain',/\b(?:stomach|abdominal|belly|tummy) (?:pain|cramps?|ache|hurts?|aching)\b|\b(?:pain|cramps?) in (?:my |the )?(?:stomach|abdomen|belly)\b|肚子疼|肚子痛|腹痛|胃痛|胃疼/,'Did stomach discomfort interrupt eating, movement, or sleep?','pain',{askSeverityFirst:true,painSite:true});
symptom('musclePain','Muscle aches',/\bmuscle (?:pain|aches?|soreness)\b|\b(?:aching|sore) muscles\b|肌肉疼|肌肉痛|肌肉酸痛/,'Did a usual movement or getting dressed become uncomfortable?','pain',{painSite:true});
symptom('jointPain','Joint pain or stiffness',/\bjoint (?:pain|aches?|stiffness)\b|\b(?:aching|sore|stiff) joints?\b|关节疼|关节痛|关节僵硬/,'Did walking, opening a container, or another usual task feel different?','pain',{painSite:true});
symptom('bonePain','Bone pain',/\bbone (?:pain|aches?)\b|骨痛|骨头疼/,'Where did it hurt, and which usual activities were affected?','pain',{painSite:true});
symptom('backPain','Back pain',/\b(?:lower )?back (?:pain|ache|hurts?|aching)\b|\b(?:sore|aching) back\b|背痛|背疼|腰痛|腰疼/,'Did sitting, getting out of bed, or moving around feel different?','pain',{painSite:true});
symptom('appetite','Reduced appetite',/\b(?:lost|loss of|poor|reduced|decreased|no) appetite\b|\b(?:not|don't|do not) (?:feel like|want to) eat\b|\bnot hungry\b|没胃口|没有胃口|食欲不振|不想吃|吃不下/,'Did you eat less than is usual for you?');
symptom('taste','Changes in taste',/\b(?:metallic|bitter|different|no|lost) taste\b|\b(?:food|everything) tastes? (?:metallic|different|bitter|bland)\b|\btaste (?:changes?|loss)\b|味觉变化|嘴里.{0,3}金属味|没有味觉|味觉丧失/,'Did a change in taste make choosing or eating food harder?');
symptom('dryMouth','Dry mouth',/\bdry mouth\b|\b(?:my )?mouth (?:is|feels?|felt|was) dry\b|口干|嘴干/,'Did dryness affect speaking, eating, or sleeping?','mouth');
symptom('swallowing','Trouble swallowing',/\b(?:trouble|difficulty|pain|painful|hard) swallowing\b|\bit hurts? to swallow\b|\bcan't swallow\b|吞咽困难|吞咽疼痛|咽东西疼|咽不下/,'Were your usual food or drinks harder to swallow?','mouth');
symptom('heartburn','Heartburn or reflux',/\bheartburn\b|\bacid reflux\b|烧心|反酸|胃灼热/,'Did the burning feeling affect a meal or lying down to rest?');
symptom('bloating','Bloating',/\bbloat(?:ed|ing)?\b|\bswollen (?:belly|stomach)\b|腹胀|肚子胀|胃胀/,'Did fullness or swelling make eating or sitting uncomfortable?');
symptom('gas','Gas',/\b(?:excess(?:ive)? gas|passing gas|flatulence|gassy)\b|胀气|排气很多|放屁很多/,'Did gas make eating, resting, or going outside less comfortable?');
symptom('hiccups','Hiccups',/\bhiccu?ps?\b|打嗝|呃逆/,'Did hiccups interrupt eating, speaking, or sleep?');
symptom('insomnia','Trouble sleeping',/\binsomnia\b|\b(?:can't|cannot|couldn't|trouble|difficulty) (?:falling asleep|sleep(?:ing)?|stay(?:ing)? asleep)\b|\b(?:awake all night|kept waking up|could not sleep)\b|失眠|睡不着|入睡困难|总是醒/,'Was it harder to fall asleep, stay asleep, or feel rested?');
symptom('sleepiness','Unusual sleepiness',/\b(?:drowsy|drowsiness|sleepy all day|unusually sleepy|very sleepy)\b|嗜睡|总想睡|特别困|很困/,'Did sleepiness make it harder to stay awake during usual activities?');
symptom('hotFlashes','Hot flashes',/\bhot (?:flashes?|flushes?)\b|潮热|烘热/,'Did a sudden feeling of heat interrupt a usual activity?');
symptom('sweating','Sweating more than usual',/\b(?:night sweats?|excessive sweating|sweating more|sweating a lot)\b|盗汗|出汗很多|夜里出汗/,'Did sweating interrupt sleep or mean you needed to change clothes?');
symptom('anxiety','Anxiety or worry',/\b(?:anxious|anxiety|panicky|panic attacks?|very worried|really worried)\b|焦虑|惊恐|很担心|特别担心/,'Did worry affect sleep, meals, or being with other people?');
symptom('sadness','Feeling low or sad',/\b(?:sad(?:ness)?|depressed|depression|feeling low|felt low|downhearted|discouraged)\b|难过|情绪低落|抑郁|沮丧/,'Did feeling low affect activities or conversations that usually matter to you?');
symptom('concentration','Trouble concentrating',/\b(?:brain fog|foggy|trouble concentrating|difficulty concentrating|can't concentrate|cannot focus|hard to focus)\b|脑雾|注意力不集中|无法集中注意力/,'Was following a conversation, reading, or finishing a usual task harder?');
symptom('memory','Memory changes',/\b(?:forgetful|forgetfulness|memory (?:problems?|changes?|loss)|trouble remembering|difficulty remembering)\b|健忘|记忆力下降|记不住事情/,'Did you have trouble remembering something you would usually remember?');
symptom('vision','Blurred vision',/\b(?:blurr(?:ed|y) vision|vision (?:is |was )?blurr(?:ed|y)|can't see clearly)\b|视物模糊|视力模糊|看不清/,'Did reading or recognizing things at a usual distance become harder?');
symptom('wateryEyes','Watery eyes',/\b(?:watery eyes|eyes (?:are |were )?watering|excessive tearing)\b|流眼泪|眼睛流泪/,'Did watering affect reading, being outside, or another usual activity?');
symptom('tinnitus','Ringing in the ears',/\b(?:tinnitus|ringing in (?:my |the )?ears?|ears? (?:are |were )?ringing)\b|耳鸣|耳朵嗡嗡响/,'Did ringing affect listening, concentrating, or sleep?');
symptom('hairLoss','Hair loss',/\b(?:hair loss|losing (?:my )?hair|hair (?:is |was )?falling out|hair thinning)\b|脱发|掉头发|头发变少/,'What change did you notice while washing, brushing, or getting ready?');
symptom('itching','Itching',/\b(?:itchy|itching|pruritus)\b|瘙痒|皮肤痒|身上痒/,'Did itching interrupt resting, dressing, or sleep?');
symptom('drySkin','Dry skin',/\bdry skin\b|\bskin (?:is|feels?|was) dry\b|皮肤干燥|皮肤很干/,'Did dryness make washing or wearing your usual clothes uncomfortable?');
symptom('hives','Hives',/\b(?:hives|urticaria|raised welts)\b|荨麻疹|风团/,'Where did the raised patches appear, and did they affect your day?');
symptom('nailChanges','Nail changes',/\bnails? (?:are |were )?(?:brittle|ridged|discolo\w*|falling off|falling out|lifting)\b|\b(?:brittle|ridged|discolo\w*) nails?\b|\bnail (?:changes?|loss|ridging|discoloration)\b|指甲变化|指甲变色|指甲脱落|指甲变脆/,'Did a nail change affect handling objects or wearing shoes?');
symptom('swelling','Swelling in an arm or leg',/\b(?:swelling|swollen (?:arm|hand|leg|ankle|foot|feet)|lymphedema|oedema|edema)\b|手臂肿|腿肿|脚肿|水肿|淋巴水肿/,'Did swelling change how clothes, rings, or shoes fit?');
symptom('breastTenderness','Breast tenderness or swelling',/\bbreast (?:pain|tenderness|swelling|soreness)\b|\b(?:tender|sore|swollen) breasts?\b|乳房疼|乳房痛|乳房肿|乳房压痛/,'Did clothing, lying down, or a usual movement feel uncomfortable?','proLibrary',{painSite:true});
symptom('urinationPain','Pain or burning when urinating',/\b(?:painful urination|dysuria|burning (?:when|while) (?:i )?(?:pee|urinate|peeing|urinating))\b|\bit hurts? to (?:pee|urinate)\b|尿痛|排尿疼痛|尿的时候疼/,'Did passing urine feel different from usual?');
symptom('urinaryFrequency','Urinating more often',/\b(?:urinary frequency|peeing more often|urinating more often|frequent urination)\b|尿频|小便次数多/,'Were trips to the bathroom more frequent than is normal for you?');
symptom('urinaryUrgency','Sudden urgency to urinate',/\b(?:urinary urgency|urgent need to (?:pee|urinate)|sudden urge to (?:pee|urinate))\b|尿急|突然很想小便/,'Did a sudden need for the bathroom interrupt what you were doing?');
symptom('urinaryLeakage','Urine leakage',/\b(?:urinary incontinence|leaking urine|urine leakage|bladder leaks?)\b|漏尿|尿失禁/,'Did leakage affect leaving home or doing a usual activity?');
symptom('vaginalDryness','Vaginal dryness',/\bvaginal dryness\b|\bdry vagina\b|阴道干涩|阴道干燥/,'Did dryness affect comfort during your usual day?');
symptom('sexualInterest','Less interest in sex',/\b(?:low libido|decreased libido|loss of libido|less interest in sex)\b|性欲下降|性欲减退/,'Is this a change from what is usual for you, and is there something you want to discuss?');
symptom('injectionSite','Injection-site pain or swelling',/\b(?:injection|infusion|port) (?:site|area)\b.{0,24}\b(?:pain|sore|red|swollen|swelling)\b|\b(?:pain|swelling|redness) at (?:my |the )?(?:injection|infusion|port)\b|注射部位.{0,8}(?:疼|肿|红)|输液部位.{0,8}(?:疼|肿|红)/,'Did discomfort around the injection or port area affect movement or clothing?','proLibrary',{painSite:true});
symptom('hoarseness','Hoarse voice',/\b(?:hoarse(?:ness)?|raspy voice|voice (?:changes?|is hoarse|sounds different))\b|声音嘶哑|嗓子哑/,'Was speaking or being heard harder than usual?');

const medicines=[];
const medicineInfo={"nab-paclitaxel":["A chemotherapy medicine (paclitaxel bound to albumin) given by infusion for breast cancer that has spread or come back.","a619008","Paclitaxel (with albumin) injection"],"pertuzumab":["A HER2-targeted antibody given by infusion, together with trastuzumab, for HER2-positive breast cancer.","a612027","Pertuzumab injection"],"ado-trastuzumab-emtansine":["A HER2-targeted antibody linked to a chemotherapy medicine, given by infusion for HER2-positive breast cancer.","a613031","Ado-trastuzumab emtansine injection"],"fam-trastuzumab-deruxtecan":["A HER2-targeted antibody linked to a chemotherapy medicine, given by infusion for HER2-positive or HER2-low breast cancer.","a620006","Fam-trastuzumab deruxtecan-nxki injection"],"trastuzumab-hyaluronidase":["A form of trastuzumab given as an injection under the skin for HER2-positive breast cancer.","a619041","Trastuzumab and hyaluronidase-oysk injection"],"phesgo":["Pertuzumab, trastuzumab and hyaluronidase combined in one injection under the skin, for HER2-positive breast cancer.","a620048","Pertuzumab, trastuzumab and hyaluronidase-zzxf injection"],"tucatinib":["A HER2-targeted tablet taken with other medicines for HER2-positive breast cancer.","a620032","Tucatinib"],"neratinib":["A HER2-targeted tablet used for HER2-positive breast cancer, including after trastuzumab-based treatment.","a617034","Neratinib"],"lapatinib":["A HER2-targeted tablet taken together with other medicines for HER2-positive advanced breast cancer.","a607055","Lapatinib"],"margetuximab":["A HER2-targeted antibody given by infusion with chemotherapy for advanced HER2-positive breast cancer.","a621004","Margetuximab-cmkb injection"],"tamoxifen":["A hormone therapy that blocks the effect of estrogen, used to treat breast cancer or lower the chance of it developing or coming back.","a682414","Tamoxifen"],"letrozole":["A hormone therapy (aromatase inhibitor) that lowers estrogen after menopause, used for hormone-receptor-positive breast cancer.","a698004","Letrozole"],"anastrozole":["A hormone therapy (aromatase inhibitor) that lowers estrogen after menopause, used for hormone-receptor-positive breast cancer.","a696018","Anastrozole"],"exemestane":["A hormone therapy (aromatase inhibitor) that lowers estrogen after menopause, used for hormone-receptor-positive breast cancer.","a607006","Exemestane"],"fulvestrant":["A hormone therapy given as an injection that blocks and lowers estrogen receptors, used for advanced hormone-receptor-positive breast cancer.","a607031","Fulvestrant injection"],"goserelin":["A hormone-lowering implant placed under the skin, used in some breast cancer treatment before menopause.","a601002","Goserelin implant"],"elacestrant":["A tablet that blocks estrogen receptors, used for some advanced hormone-receptor-positive, HER2-negative breast cancers.","a623011","Elacestrant"],"imlunestrant":["A tablet that blocks and breaks down estrogen receptors, used for some advanced hormone-receptor-positive, HER2-negative breast cancers.","a625104","Imlunestrant"],"toremifene":["A hormone therapy that blocks estrogen, used for advanced breast cancer after menopause.","a608003","Toremifene"],"palbociclib":["A CDK4/6 inhibitor taken with hormone therapy for hormone-receptor-positive, HER2-negative advanced breast cancer.","a615013","Palbociclib"],"ribociclib":["A CDK4/6 inhibitor taken with hormone therapy for hormone-receptor-positive, HER2-negative breast cancer.","a617008","Ribociclib"],"abemaciclib":["A CDK4/6 inhibitor taken with hormone therapy for hormone-receptor-positive, HER2-negative breast cancer.","a617049","Abemaciclib"],"ribociclib-letrozole":["A package that combines ribociclib and letrozole for hormone-receptor-positive, HER2-negative breast cancer. The link is to the ribociclib page.","a617008","Ribociclib"],"olaparib":["A PARP inhibitor tablet for some breast cancers in people with an inherited BRCA gene change.","a614060","Olaparib"],"talazoparib":["A PARP inhibitor capsule for some breast cancers in people with an inherited BRCA gene change.","a618070","Talazoparib"],"alpelisib":["A tablet used with fulvestrant for some advanced breast cancers that have a PIK3CA gene change.","a619036","Alpelisib"],"capivasertib":["A tablet used with fulvestrant for some advanced breast cancers with specific gene changes.","a623056","Capivasertib"],"everolimus":["A tablet used with exemestane for advanced hormone-receptor-positive breast cancer after other hormone therapy.","a609032","Everolimus"],"inavolisib":["A tablet used with other medicines for some advanced breast cancers that have a PIK3CA gene change.","a624068","Inavolisib"],"pembrolizumab":["An immunotherapy given by infusion, used with chemotherapy for some triple-negative breast cancers.","a614048","Pembrolizumab injection"],"sacituzumab-govitecan":["An antibody linked to a chemotherapy medicine, given by infusion for some advanced breast cancers.","a620034","Sacituzumab govitecan-hziy injection"],"datopotamab-deruxtecan":["An antibody linked to a chemotherapy medicine, given by infusion for some advanced hormone-receptor-positive, HER2-negative breast cancers.","a625030","Datopotamab deruxtecan-dlnk injection"],"epirubicin":["An anthracycline chemotherapy medicine used for early breast cancer after surgery.","a603003","Epirubicin"],"eribulin":["A chemotherapy medicine given by infusion for breast cancer that has spread, after earlier treatment.","a611007","Eribulin injection"],"gemcitabine":["A chemotherapy medicine given by infusion, used with paclitaxel for some advanced breast cancers.","a696019","Gemcitabine injection"],"fluorouracil":["A chemotherapy medicine given by infusion, used in combination regimens for breast cancer.","a682708","Fluorouracil injection"],"methotrexate":["A chemotherapy medicine used in combination regimens for breast cancer.","a682019","Methotrexate"],"ixabepilone":["A chemotherapy medicine given by infusion for advanced breast cancer after other chemotherapy.","a608042","Ixabepilone injection"],"megestrol":["A hormone medicine; the tablet form is used for advanced breast cancer.","a682003","Megestrol"],"thiotepa":["A chemotherapy medicine that can be used for breast cancer, given by injection.","a682821","Thiotepa injection"],"vinblastine":["A chemotherapy medicine given by injection into a vein; breast cancer is one of the cancers it treats.","a682848","Vinblastine"],"pamidronate":["A medicine given by infusion that lowers high calcium and protects bone when cancer has spread to bone.","a601163","Pamidronate injection"],"dexamethasone":["A steroid that lowers inflammation. In cancer care it is often given around treatment to help prevent nausea and allergic reactions.","a682792","Dexamethasone"],"prochlorperazine":["A medicine for severe nausea and vomiting.","a682116","Prochlorperazine"],"olanzapine":["A medicine approved for conditions such as schizophrenia and bipolar disorder; cancer teams also sometimes prescribe it to help prevent nausea.","a601213","Olanzapine"],"metoclopramide":["A medicine that helps the stomach empty and eases heartburn and nausea; the injection is also used for chemotherapy-related nausea.","a684035","Metoclopramide"],"aprepitant":["A medicine that helps prevent nausea and vomiting caused by chemotherapy.","a604003","Aprepitant"],"fosaprepitant":["An injection form of aprepitant that helps prevent nausea and vomiting caused by chemotherapy.","a617042","Aprepitant/fosaprepitant injection"],"granisetron":["A medicine that helps prevent nausea and vomiting caused by chemotherapy or radiation.","a601211","Granisetron"],"palonosetron":["An injection that helps prevent nausea and vomiting caused by chemotherapy.","a610002","Palonosetron injection"],"lorazepam":["A sedative used for anxiety. It can cause drowsiness.","a682053","Lorazepam"],"loperamide":["A medicine that slows diarrhea.","a682280","Loperamide"],"senna":["A laxative used for constipation.","a601112","Senna"],"docusate":["A stool softener used to ease constipation.","a601113","Stool softeners"],"polyethylene-glycol":["A laxative that draws water into the bowel to treat constipation.","a603032","Polyethylene glycol 3350"],"acetaminophen":["Relieves mild pain and lowers fever. Because it can lower a fever, ask your team when to check your temperature before taking it.","a681004","Acetaminophen"],"ibuprofen":["An anti-inflammatory pain reliever. Ask your team whether it is safe with your treatment, because it can raise the risk of bleeding.","a682159","Ibuprofen"],"gabapentin":["A medicine for nerve pain and seizures.","a694007","Gabapentin"],"pregabalin":["A medicine for nerve pain.","a605045","Pregabalin"],"omeprazole":["A medicine that lowers stomach acid, used for heartburn and ulcers.","a693050","Omeprazole"],"famotidine":["A medicine that lowers stomach acid, used for heartburn and ulcers.","a687011","Famotidine"],"filgrastim":["An injection that helps the body make white blood cells, lowering the risk of infection during chemotherapy.","a692033","Filgrastim injection"],"pegfilgrastim":["A long-acting injection that helps the body make white blood cells, lowering the risk of infection during chemotherapy.","a607058","Pegfilgrastim injection"]};
const medicineSources={};
const MEDLINE='https://medlineplus.gov/druginfo/meds/';
function medicine(id,name,aliases,category='Cancer treatment',source='breastDrugs'){
 const info=medicineInfo[id];
 if(info){medicineSources['med-'+id]={title:'MedlinePlus · '+info[2],url:MEDLINE+info[1]+'.html'};}
 medicines.push({id,name,aliases:[name.toLowerCase(),...aliases.map(a=>a.toLowerCase())],category,source:info?'med-'+id:source,purpose:info?info[0]:'Keep the medicine name, any amount you reported, and when you used it with your notes. Your own prescription or care plan supplies the directions.'});
}
medicine('nab-paclitaxel','Albumin-bound paclitaxel',['nab-paclitaxel','nab paclitaxel','abraxane','白蛋白紫杉醇']);
medicine('pertuzumab','Pertuzumab',['perjeta','帕妥珠单抗']);
medicine('ado-trastuzumab-emtansine','Ado-trastuzumab emtansine',['trastuzumab emtansine','t-dm1','tdm1','kadcyla','恩美曲妥珠单抗']);
medicine('fam-trastuzumab-deruxtecan','Fam-trastuzumab deruxtecan',['fam-trastuzumab deruxtecan-nxki','trastuzumab deruxtecan','t-dxd','tdxd','enhertu','德曲妥珠单抗']);
medicine('trastuzumab-hyaluronidase','Trastuzumab and hyaluronidase',['herceptin hylecta']);
medicine('phesgo','Pertuzumab, trastuzumab and hyaluronidase',['phesgo']);
medicine('tucatinib','Tucatinib',['tukysa','图卡替尼']);
medicine('neratinib','Neratinib',['nerlynx','来那替尼']);
medicine('lapatinib','Lapatinib',['tykerb','拉帕替尼']);
medicine('margetuximab','Margetuximab',['margenza']);
medicine('tamoxifen','Tamoxifen',['soltamox','nolvadex','他莫昔芬'],'Hormone treatment');
medicine('letrozole','Letrozole',['femara','来曲唑'],'Hormone treatment');
medicine('anastrozole','Anastrozole',['arimidex','阿那曲唑'],'Hormone treatment');
medicine('exemestane','Exemestane',['aromasin','依西美坦'],'Hormone treatment');
medicine('fulvestrant','Fulvestrant',['faslodex','氟维司群'],'Hormone treatment');
medicine('goserelin','Goserelin',['zoladex','戈舍瑞林'],'Hormone treatment');
medicine('elacestrant','Elacestrant',['orserdu'],'Hormone treatment');
medicine('imlunestrant','Imlunestrant',['inluriyo'],'Hormone treatment');
medicine('toremifene','Toremifene',['fareston'],'Hormone treatment');
medicine('palbociclib','Palbociclib',['ibrance','哌柏西利']);
medicine('ribociclib','Ribociclib',['kisqali','瑞波西利']);
medicine('abemaciclib','Abemaciclib',['verzenio','阿贝西利']);
medicine('ribociclib-letrozole','Ribociclib and letrozole',['kisqali femara co-pack']);
medicine('olaparib','Olaparib',['lynparza','奥拉帕利']);
medicine('talazoparib','Talazoparib',['talzenna','他拉唑帕利']);
medicine('alpelisib','Alpelisib',['piqray','阿培利司']);
medicine('capivasertib','Capivasertib',['truqap','卡匹色替']);
medicine('everolimus','Everolimus',['afinitor disperz','afinitor','依维莫司']);
medicine('inavolisib','Inavolisib',['itovebi']);
medicine('pembrolizumab','Pembrolizumab',['keytruda','帕博利珠单抗']);
medicine('sacituzumab-govitecan','Sacituzumab govitecan',['sacituzumab govitecan-hziy','trodelvy','戈沙妥珠单抗']);
medicine('datopotamab-deruxtecan','Datopotamab deruxtecan',['datopotamab deruxtecan-dlnk','datroway']);
medicine('epirubicin','Epirubicin',['ellence','表柔比星']);
medicine('eribulin','Eribulin',['halaven','艾立布林']);
medicine('gemcitabine','Gemcitabine',['gemzar','infugem','吉西他滨']);
medicine('fluorouracil','Fluorouracil',['5-fu','5 fu','氟尿嘧啶']);
medicine('methotrexate','Methotrexate',['trexall','甲氨蝶呤']);
medicine('ixabepilone','Ixabepilone',['ixempra']);
medicine('megestrol','Megestrol',['megestrol acetate']);
medicine('thiotepa','Thiotepa',['tepadina']);
medicine('vinblastine','Vinblastine',['vinblastine sulfate']);
medicine('pamidronate','Pamidronate',['aredia'],'Bone treatment');
medicine('dexamethasone','Dexamethasone',['decadron','地塞米松'],'Supportive care','rxnorm');
medicine('prochlorperazine','Prochlorperazine',['compazine'],'Supportive care','rxnorm');
medicine('olanzapine','Olanzapine',['zyprexa','奥氮平'],'Supportive care','rxnorm');
medicine('metoclopramide','Metoclopramide',['reglan','胃复安','甲氧氯普胺'],'Supportive care','rxnorm');
medicine('aprepitant','Aprepitant',['emend','阿瑞匹坦'],'Supportive care','rxnorm');
medicine('fosaprepitant','Fosaprepitant',['fosaprepitant dimeglumine'],'Supportive care','rxnorm');
medicine('granisetron','Granisetron',['kytril','格拉司琼'],'Supportive care','granisetron');
medicine('palonosetron','Palonosetron',['aloxi','帕洛诺司琼'],'Supportive care','palonosetron');
medicine('lorazepam','Lorazepam',['ativan','劳拉西泮'],'Supportive care','rxnorm');
medicine('loperamide','Loperamide',['imodium','洛哌丁胺'],'Supportive care','rxnorm');
medicine('senna','Senna',['senokot','番泻叶'],'Supportive care','rxnorm');
medicine('docusate','Docusate',['colace','多库酯'],'Supportive care','rxnorm');
medicine('polyethylene-glycol','Polyethylene glycol',['polyethylene glycol 3350','miralax','聚乙二醇'],'Supportive care','rxnorm');
medicine('acetaminophen','Acetaminophen',['tylenol','paracetamol','对乙酰氨基酚','扑热息痛'],'Supportive care','rxnorm');
medicine('ibuprofen','Ibuprofen',['advil','motrin','布洛芬'],'Supportive care','rxnorm');
medicine('gabapentin','Gabapentin',['neurontin','加巴喷丁'],'Supportive care','rxnorm');
medicine('pregabalin','Pregabalin',['lyrica','普瑞巴林'],'Supportive care','rxnorm');
medicine('omeprazole','Omeprazole',['prilosec','奥美拉唑'],'Supportive care','rxnorm');
medicine('famotidine','Famotidine',['pepcid','法莫替丁'],'Supportive care','rxnorm');
medicine('filgrastim','Filgrastim',['neupogen','非格司亭'],'Supportive care','rxnorm');
medicine('pegfilgrastim','Pegfilgrastim',['neulasta','培非格司亭'],'Supportive care','rxnorm');

const api={symptoms,medicines,checked:'2026-11-29',sources:{...medicineSources,
 proLibrary:{title:'NCI · Patient-reported symptom terminology',url:'https://healthcaredelivery.cancer.gov/pro-ctcae/terms.html'},
 breastDrugs:{title:'NCI · Breast-cancer drug names',url:'https://www.cancer.gov/about-cancer/treatment/drugs/breast'},
 rxnorm:{title:'NLM · RxNorm medicine vocabulary',url:'https://www.nlm.nih.gov/research/umls/rxnorm/overview.html'},
 granisetron:{title:'MedlinePlus · Granisetron',url:'https://medlineplus.gov/druginfo/meds/a601211.html'},
 palonosetron:{title:'MedlinePlus · Palonosetron injection',url:'https://medlineplus.gov/druginfo/meds/a610002.html'}
}};
root.BetweenwellVocabulary=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
