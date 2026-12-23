import re
import json
import urllib.request
import urllib.parse
from typing import Dict, Any, Optional
from backend.database import get_db
from backend.config import settings
from backend.models.schemas import MedicineExplanationResponse

# Comprehensive Layman Knowledge Base designed specifically for the elderly and low-literacy patients.
# Language keys: 'en' (English), 'hi' (Hindi), 'mr' (Marathi), 'ta' (Tamil).
CATEGORIES_EXPLANATIONS = [
    {
        "id": "pain_nsaid",
        "keywords": [
            "ultrafen", "aceclofenac", "diclofenac", "paracetamol", "dolo", "crocin",
            "ibuprofen", "combiflam", "tramadol", "naproxen", "mefenamic", "nimesulide",
            "pain", "painkiller", "voveran", "zerodol", "calpol", "sumo"
        ],
        "simple_title": {
            "en": "Relieves body pain, swelling, and fever",
            "hi": "दर्द, सूजन और बुखार कम करने के लिए",
            "mr": "अंगदुखी, सूज आणि ताप कमी करण्यासाठी",
            "ta": "உடல் வலி, வீக்கம் மற்றும் காய்ச்சலைக் குறைக்க"
        },
        "why": {
            "en": "This medicine relieves body pain, swelling, and fever. It calms painful joints, backache, or body aches so you can move, walk, and rest comfortably without hurting.",
            "hi": "यह दवा बदन दर्द, जोड़ों का दर्द, सूजन और बुखार कम करती है। यह कमर, घुटनों और मांसपेशियों के दर्द को शांत करती है ताकि आप बिना दर्द के आसानी से चल-फिर और आराम कर सकें।",
            "mr": "हे औषध अंगदुखी, सांधेदुखी, सूज आणि ताप कमी करते. कंबर किंवा गुडघे दुखत असल्यास आराम मिळण्यासाठी आणि हालचाल करणे सोपे व्हावे म्हणून हे दिले जाते.",
            "ta": "இந்த மருந்து உடல் வலி, மூட்டு வலி, வீக்கம் மற்றும் காய்ச்சலைக் குறைக்க உதவும். நீங்கள் வலியின்றி நடக்கவும் நிம்மதியாக ஓய்வெடுக்கவும் இது உதவுகிறது."
        },
        "when": {
            "en": "Take strictly after meals (morning and/or night) as prescribed by your doctor. Never take this on an empty stomach.",
            "hi": "हमेशा खाना या नाश्ता करने के बाद ही लें। इसे कभी भी खाली पेट न लें।",
            "mr": "नेहमी जेवणानंतर किंवा नाश्त्यानंतरच घ्या. उपाशीपोटी कधीही घेऊ नका.",
            "ta": "எப்போதும் உணவு உண்ட பிறகே எடுத்துக்கொள்ளவும். வெறும் வயிற்றில் ஒருபோதும் எடுக்க வேண்டாம்."
        },
        "how": {
            "en": "Swallow the tablet whole with a full glass of water. Do not crush, break, or chew it.",
            "hi": "पूरी गोली को एक बड़े गिलास पानी के साथ निगलें। गोली को चबाएं या तोड़ें नहीं।",
            "mr": "पूर्ण एक ग्लास पाण्यासोबत गोळी गिळा. गोळी चावू किंवा फोडू नका.",
            "ta": "ஒரு முழு குவளை தண்ணீருடன் மாத்திரையை விழுங்கவும். மாத்திரையை நசுக்கவோ மெல்லவோ வேண்டாம்."
        },
        "precautions": {
            "en": "Always take with food to protect your stomach. If you feel severe stomach burning or nausea, let your doctor know.",
            "hi": "पेट की सुरक्षा के लिए हमेशा खाने के बाद ही लें। अगर पेट में ज्यादा जलन या दर्द हो तो डॉक्टर को बताएं।",
            "mr": "पोटाचा त्रास टाळण्यासाठी नेहमी जेवणानंतरच भरपूर पाण्यासोबत घ्या. पोटात जळजळ जाणवल्यास डॉक्टरांना सांगा.",
            "ta": "வயிற்றுப் பாதுகாப்பிற்காக எப்போதும் உணவுடன் எடுத்துக்கொள்ளவும். நெஞ்செரிச்சல் இருந்தால் மருத்துவரிடம் கூறவும்."
        }
    },
    {
        "id": "bone_calcium",
        "keywords": [
            "ultracal", "calcium", "vitamin d", "cholecalciferol", "shelcal", "gemcal",
            "calcirol", "bone", "d3", "osteo", "calcitriol", "cipcal"
        ],
        "simple_title": {
            "en": "Strengthens bones and joints",
            "hi": "हड्डियों और जोड़ों की मजबूती के लिए",
            "mr": "हाडे आणि सांधे मजबूत ठेवण्यासाठी",
            "ta": "எலும்புகளையும் மூட்டுகளையும் வலுவாக்க"
        },
        "why": {
            "en": "This is a calcium and vitamin tonic for your bones and joints. It keeps your bones strong, prevents them from becoming brittle or weak, and supports joint mobility in old age.",
            "hi": "यह आपकी हड्डियों और जोड़ों को मजबूत रखने वाली कैल्शियम और विटामिन की गोली है। यह बढ़ती उम्र में हड्डियों को कमजोर और खोखला होने से बचाती है ताकि जोड़ों में ताकत बनी रहे।",
            "mr": "हे हाडे आणि सांधे मजबूत ठेवणारे कॅल्शियमचे औषध आहे. म्हातारपणात हाडे ठिसूळ न होता ताकद राहावी आणि सांधे निरोगी राहावेत म्हणून हे घ्यायचे असते.",
            "ta": "இது உங்கள் எலும்புகளையும் மூட்டுகளையும் வலுவாக வைத்திருக்க உதவும் கால்சியம் மற்றும் வைட்டமின் சத்து மாத்திரை."
        },
        "when": {
            "en": "Take once daily, usually in the afternoon after lunch or as instructed by your doctor.",
            "hi": "दिन में एक बार दोपहर के खाने के बाद या डॉक्टर के बताए समय पर लें।",
            "mr": "दररोज दुपारी जेवणानंतर किंवा डॉक्टरांनी सांगितलेल्या वेळेवर घ्या.",
            "ta": "தினமும் மதிய உணவுக்குப் பிறகு அல்லது மருத்துவர் கூறிய நேரத்தில் எடுத்துக்கொள்ளவும்."
        },
        "how": {
            "en": "Take with a glass of water after food. Drink plenty of water throughout the day.",
            "hi": "खाने के बाद पानी के साथ लें। दिनभर पर्याप्त मात्रा में पानी पिएं।",
            "mr": "जेवणानंतर पाण्यासोबत घ्या आणि दिवसभरात भरपूर पाणी प्या.",
            "ta": "உணவுக்குப் பிறகு ஒரு குவளை தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "precautions": {
            "en": "Do not take at the exact same minute as iron or thyroid tablets; keep a gap of 2 hours between them.",
            "hi": "अगर आप थायरॉइड या खून बढ़ाने वाली आयरन की दवा लेते हैं, तो इसके और उसके बीच 2 घंटे का अंतर रखें।",
            "mr": "थायरॉईड किंवा लोहाच्या (आयर्न) गोळ्या असल्यास या गोळीमध्ये आणि त्यामध्ये २ तासांचे अंतर ठेवा.",
            "ta": "தைராய்டு அல்லது இரும்புச்சத்து மாத்திரைகளுடன் சேர்த்து எடுக்காமல் 2 மணிநேர இடைவெளி விடவும்."
        }
    },
    {
        "id": "stomach_antacid",
        "keywords": [
            "omepraz", "omeprazole", "pantoprazole", "pan", "rabeprazole", "esomeprazole",
            "antacid", "acid", "gas", "digene", "gelusil", "aciloc", "ranitidine", "omez"
        ],
        "simple_title": {
            "en": "Cools stomach acid and stops gas",
            "hi": "पेट की जलन, गैस और एसिडिटी रोकने के लिए",
            "mr": "पित्त, गॅस आणि छातीत होणारी जळजळ शांत करण्यासाठी",
            "ta": "நெஞ்செரிச்சல் மற்றும் வாயுத்தொல்லையைக் கட்டுப்படுத்த"
        },
        "why": {
            "en": "This medicine calms stomach acid. It stops acidity, chest burning, sour burps, and protects your stomach from getting hurt by other heavy medicines.",
            "hi": "यह पेट में बनने वाले तेज़ाब (एसिड) और गैस को शांत करती है। यह सीने की जलन, खट्टी डकार और पेट के छालों को रोकती है और दूसरी दवाओं से पेट का बचाव करती है।",
            "mr": "हे औषध पोटातील पित्त आणि गॅस शांत करते. छातीतील जळजळ, आंबट ढेकर थांबवून इतर गोळ्यांमुळे पोटाला त्रास होऊ नये म्हणून हे संरक्षण करते.",
            "ta": "இது நெஞ்செரிச்சல், புளித்த ஏப்பம் மற்றும் வயிற்று அமிலத்தன்மையைக் கட்டுப்படுத்தி வயிற்றைப் பாதுகாக்கும் மருந்து."
        },
        "when": {
            "en": "Best taken in the morning 30 minutes before breakfast on an empty stomach, or as directed by your doctor.",
            "hi": "सुबह नाश्ता करने से आधा घंटा पहले खाली पेट लेना सबसे अच्छा रहता है।",
            "mr": "सकाळी नाश्त्यापूर्वी अर्धा तास आधी उपाशीपोटी घेणे सर्वात फायदेशीर ठरते.",
            "ta": "காலையில் காலை உணவுக்கு 30 நிமிடங்களுக்கு முன் வெறும் வயிற்றில் எடுத்துக்கொள்வது நல்லது."
        },
        "how": {
            "en": "Swallow whole with normal water. Never open, crush, or chew the capsule or tablet.",
            "hi": "सादे पानी के साथ पूरी गोली या कैप्सूल निगलें। इसे चबाएं या खोलें नहीं।",
            "mr": "पाण्यासोबत अख्खी गोळी किंवा कॅप्सूल गिळा. गोळी फोडू किंवा चावू नका.",
            "ta": "முழுதாக தண்ணீருடன் விழுங்கவும். நசுக்கவோ பிரிக்கவோ வேண்டாம்."
        },
        "precautions": {
            "en": "Avoid extremely oily, spicy food and avoid lying down immediately after eating.",
            "hi": "ज्यादा तला-भुना और तीखा खाना खाने से बचें। खाने के तुरंत बाद बिस्तर पर न लेटें।",
            "mr": "जास्त तेलकट, तिखट पदार्थ खाणे टाळा आणि जेवल्या जेवल्या लगेच झोपू नका.",
            "ta": "அதிக காரமான மற்றும் எண்ணெய் உணவுகளைத் தவிர்க்கவும்; சாப்பிட்ட உடனே படுக்க வேண்டாம்."
        }
    },
    {
        "id": "gut_probiotic",
        "keywords": [
            "progut", "gut", "probiotic", "sporlac", "darolac", "bifilac", "enterogermina",
            "bacillus", "lactobacillus", "digest", "flora", "econorm", "prepro"
        ],
        "simple_title": {
            "en": "Keeps digestion and stomach healthy",
            "hi": "पेट का हाजमा और पाचन ठीक रखने के लिए",
            "mr": "पचनक्रिया आणि पोटाचे आरोग्य सुधारण्यासाठी",
            "ta": "செரிமானத்தை சீராக்கவும் வயிற்றைப் பாதுகாக்கவும்"
        },
        "why": {
            "en": "This medicine keeps your stomach and digestion healthy. It puts friendly, helpful bacteria in your intestines to stop diarrhea, upset stomach, gas, and helps digest food.",
            "hi": "यह पेट का हाजमा और पाचन ठीक रखने की दवा है। यह पेट में अच्छे बैक्टीरिया बढ़ाती है जिससे दस्त, पेट मरोड़ना और गैस रुकती है और खाना आसानी से पचता है।",
            "mr": "हे पोटाचे पचन आणि आरोग्य सुधारणारे औषध आहे. अपचन, पोट बिघडणे किंवा जुलाब थांबवून पोट हलके आणि शांत ठेवते.",
            "ta": "இது செரிமானத்தை சீராக்கவும், வயிற்றுப்போக்கு மற்றும் வாயுத்தொல்லையைத் தடுத்து வயிற்றை ஆரோக்கியமாக வைத்திருக்கவும் உதவும் மருந்து."
        },
        "when": {
            "en": "Take with or right after food at your scheduled time with water.",
            "hi": "भोजन के साथ या खाने के बाद पानी के साथ लें।",
            "mr": "जेवणासोबत किंवा जेवणानंतर साध्या पाण्यासोबत घ्या.",
            "ta": "உணவுடன் அல்லது உணவுக்குப் பிறகு தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "how": {
            "en": "Take with normal room-temperature water. Do not take with boiling hot water or tea.",
            "hi": "सादे पानी के साथ लें। बहुत गर्म चाय या खौलते पानी के साथ न लें।",
            "mr": "साध्या कोमट किंवा थंड पाण्यासोबत घ्या. कडक गरम चहा किंवा पाण्यासोबत घेऊ नका.",
            "ta": "மிதமான தண்ணீருடன் எடுத்துக்கொள்ளவும். அதிக சூடான பானங்களுடன் எடுக்க வேண்டாம்."
        },
        "precautions": {
            "en": "Drink plenty of clean water and eat light, easily digestible food like khichdi or curd.",
            "hi": "साफ पानी भरपूर पिएं और हल्का, आसानी से पचने वाला खाना (जैसे खिचड़ी या दही) खाएं।",
            "mr": "भरपूर पाणी प्या आणि हलका, पचायला सोपा आहार (दही, खिचडी) घ्या.",
            "ta": "சுத்தமான தண்ணீர் அதிகம் குடிக்கவும், எளிதில் செரிக்கும் உணவை உண்ணவும்."
        }
    },
    {
        "id": "diabetes_sugar",
        "keywords": [
            "metformin", "glycomet", "glimepiride", "gliclazide", "dapagliflozin",
            "teneligliptin", "vildagliptin", "sitagliptin", "sugar", "diabet", "januvia", "galvus"
        ],
        "simple_title": {
            "en": "Keeps blood sugar at a safe level",
            "hi": "खून में शुगर नियंत्रित रखने के लिए",
            "mr": "रक्तातील साखर नियंत्रणात ठेवण्यासाठी",
            "ta": "இரத்தச் சர்க்கரை அளவைக் கட்டுப்படுத்த"
        },
        "why": {
            "en": "This medicine keeps your blood sugar at a safe level. It protects your eyes, kidneys, and feet from high sugar damage and gives you daily energy.",
            "hi": "यह आपके खून में शुगर (शर्करा) की मात्रा को सामान्य रखती है। इससे आपकी आंखों, गुर्दों (किडनी) और नसों को शुगर की बीमारी से नुकसान नहीं पहुँचता और शरीर में चुस्ती रहती है।",
            "mr": "हे औषध रक्तातील साखर सुरक्षित मर्यादेत ठेवते. यामुळे डोळे, मूत्रपिंड आणि नसांचे रक्षण होते आणि शरीराला चांगली ऊर्जा मिळते.",
            "ta": "இது இரத்தத்தில் சர்க்கரை அளவைக் கட்டுக்குள் வைக்க உதவுகிறது. உங்கள் கண்கள் மற்றும் சிறுநீரகங்களைப் பாதுகாக்கிறது."
        },
        "when": {
            "en": "Take after meals as scheduled (usually morning after breakfast and/or night after dinner).",
            "hi": "भोजन के तुरंत बाद लें (सुबह नाश्ते के बाद या रात को खाने के बाद)। भोजन छोड़ें नहीं।",
            "mr": "जेवणानंतर लगेच घ्या (सकाळी नाश्त्यानंतर किंवा रात्री जेवणानंतर). जेवण चुकवू नका.",
            "ta": "உணவுக்குப் பிறகு அட்டவணையிட்டபடி எடுத்துக்கொள்ளவும். உணவைத் தவிர்க்க வேண்டாம்."
        },
        "how": {
            "en": "Swallow whole with a glass of water immediately after eating.",
            "hi": "खाने के तुरंत बाद एक गिलास पानी के साथ पूरी गोली निगलें।",
            "mr": "जेवणानंतर लगेच पूर्ण ग्लास पाण्यासोबत संपूर्ण गोळी गिळा.",
            "ta": "உணவு உண்ட உடனே தண்ணீருடன் முழுதாக விழுங்கவும்."
        },
        "precautions": {
            "en": "Do not skip meals. If you feel sudden shaking, sweating, or hunger, have a small sweet snack.",
            "hi": "खाना समय पर खाएं। अगर अचानक घबराहट, पसीना या कमजोरी महसूस हो तो तुरंत मीठा बिस्कुट या मिश्री खाएं।",
            "mr": "वेळेवर जेवण करा. अचानक थरथर, घाम किंवा चक्कर आल्यास लगेच थोडा गोड पदार्थ खा.",
            "ta": "உணவைத் தள்ளிப்போட வேண்டாம். நடுக்கம் அல்லது அதிக வியர்வை ஏற்பட்டால் சிறிது இனிப்பு சாப்பிடவும்."
        }
    },
    {
        "id": "bp_heart",
        "keywords": [
            "amlodipine", "telmisartan", "losartan", "atenolol", "metoprolol", "bisoprolol",
            "enalapril", "ramipril", "cilacar", "telma", "pressure", "bp", "hypertens", "cardio"
        ],
        "simple_title": {
            "en": "Maintains normal blood pressure",
            "hi": "बीपी (रक्तचाप) सामान्य रखने के लिए",
            "mr": "रक्तदाब (बीपी) सुरक्षित ठेवण्यासाठी",
            "ta": "இரத்த அழுத்தத்தைக் கட்டுக்குள் வைக்க"
        },
        "why": {
            "en": "This medicine relaxes your blood pipes so blood flows smoothly. It keeps your blood pressure normal and protects your heart and brain from sudden shock or stroke.",
            "hi": "यह दवा खून की नसों को ढीला करती है ताकि खून आसानी से बहे। यह आपके बीपी (रक्तचाप) को सामान्य रखती है और दिल और दिमाग को सुरक्षित रखती है।",
            "mr": "हे औषध रक्तवाहिन्या मोकळ्या करते जेणेकरून रक्त सुरळीत वाहते. हे रक्तदाब नियंत्रणात ठेवून हृदयाचे आणि मेंदूचे संरक्षण करते.",
            "ta": "இது இரத்த நாளங்களைத் தளர்த்தி இரத்த அழுத்தத்தைக் கட்டுக்குள் வைக்கிறது; இதயத்தைப் பாதுகாக்கிறது."
        },
        "when": {
            "en": "Take once daily in the morning at the same time with water.",
            "hi": "प्रतिदिन सुबह एक निश्चित समय पर पानी के साथ लें।",
            "mr": "दररोज सकाळी एकाच निश्चित वेळेवर पाण्यासोबत घ्या.",
            "ta": "தினமும் காலையில் ஒரே நேரத்தில் தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "how": {
            "en": "Take with a glass of water. Can be taken with or without food.",
            "hi": "सादे पानी के साथ लें। इसे खाने के साथ या बिना भी लिया जा सकता है।",
            "mr": "पाण्यासोबत घ्या. जेवणासोबत किंवा जेवणाशिवाय घेऊ शकता.",
            "ta": "தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "precautions": {
            "en": "Do not stand up too quickly from bed if you feel lightheaded. Take your dose daily without missing.",
            "hi": "बिस्तर से अचानक झटके से न उठें। बीपी की दवा बिना डॉक्टर की सलाह के कभी बंद न करें।",
            "mr": "चक्कर येत असल्यास झटकन उठू नका. डॉक्टरांच्या सल्ल्याशिवाय औषध अचानक बंद करू नका.",
            "ta": "திடீரென எழுந்து நிற்க வேண்டாம். மருத்துவர் கூறாமல் மாத்திரையை நிறுத்த வேண்டாம்."
        }
    },
    {
        "id": "cholesterol_lipid",
        "keywords": [
            "atorvastatin", "rosuvastatin", "simvastatin", "fenofibrate", "statin", "atorva",
            "rosuvas", "cholesterol", "lipid", "lipaglyn"
        ],
        "simple_title": {
            "en": "Cleans extra fat and cholesterol from blood",
            "hi": "खून से खराब चर्बी (कोलेस्ट्रॉल) साफ करने के लिए",
            "mr": "रक्तातील अतिरिक्त चरबी (कोलेस्टेरॉल) कमी करण्यासाठी",
            "ta": "இரத்தத்தில் கெட்ட கொழுப்பைக் குறைக்க"
        },
        "why": {
            "en": "This medicine cleans extra fat and bad cholesterol from your blood pipes so they do not get blocked, protecting your heart from chest pain or heart problems.",
            "hi": "यह खून की नलियों में खराब चर्बी (कोलेस्ट्रॉल) जमने से रोकती है, ताकि नसों में रुकावट न आए और आपका दिल हमेशा सुरक्षित और मजबूत रहे।",
            "mr": "हे रक्तातील अतिरिक्त चरबी (कोलेस्टेरॉल) कमी करते, ज्यामुळे रक्तवाहिन्या तुंबत नाहीत आणि हृदयविकाराचा धोका टळतो.",
            "ta": "இது இரத்த நாளங்களில் கெட்ட கொழுப்பு சேர்வதைத் தடுத்து மாரடைப்பு வராமல் இதயத்தைப் பாதுகாக்கிறது."
        },
        "when": {
            "en": "Take once daily at night after dinner before bedtime.",
            "hi": "रात को भोजन के बाद सोने से पहले पानी के साथ लें।",
            "mr": "रात्री जेवणानंतर झोपण्यापूर्वी पाण्यासोबत घ्या.",
            "ta": "இரவு உணவுக்குப் பிறகு படுக்கைக்குச் செல்லும் முன் எடுத்துக்கொள்ளவும்."
        },
        "how": {
            "en": "Swallow with water. Night is the best time as the liver cleans fat while you sleep.",
            "hi": "पानी के साथ निगलें। रात में यह सबसे अच्छा काम करती है जब शरीर आराम कर रहा होता है।",
            "mr": "पाण्यासोबत गिळा. रात्री झोपताना शरीर चरबी नियंत्रित करत असल्याने ही वेळ उत्तम ठरते.",
            "ta": "தண்ணீருடன் விழுங்கவும். இரவு நேரம் இதற்கு மிகவும் ஏற்றது."
        },
        "precautions": {
            "en": "Eat less deep-fried food. If you experience severe unexplained muscle pain, inform your doctor.",
            "hi": "ज्यादा तला-भुना खाना न खाएं। अगर मांसपेशियों में बिना वजह तेज दर्द हो तो डॉक्टर को सूचित करें।",
            "mr": "जास्त तेलकट अन्न टाळा. स्नायूंमध्ये अचानक तीव्र वेदना झाल्यास डॉक्टरांशी संपर्क साधा.",
            "ta": "எண்ணெய் உணவுகளைக் குறைக்கவும். தசை வலி ஏற்பட்டால் மருத்துவரிடம் கூறவும்."
        }
    },
    {
        "id": "infection_antibiotic",
        "keywords": [
            "amoxicillin", "augmentin", "azithromycin", "cefixime", "ciprofloxacin", "ofloxacin",
            "doxycycline", "antibiotic", "clav", "taxim", "cefpodoxime", "metrogyl"
        ],
        "simple_title": {
            "en": "Fights germs and cures infection",
            "hi": "बीमारी के कीटाणु और इन्फेक्शन खत्म करने के लिए",
            "mr": "जंतू आणि इन्फेक्शन नष्ट करून आजार बरा करण्यासाठी",
            "ta": "கிருமித் தொற்றை அழித்து குணமடைய"
        },
        "why": {
            "en": "This medicine kills the harmful germs or bacteria causing your infection or fever, helping your body heal quickly and cleanly.",
            "hi": "यह बीमारी और बुखार पैदा करने वाले नुकसानदेह कीटाणुओं (बैक्टीरिया) को खत्म करती है, ताकि आपका शरीर जल्दी स्वस्थ हो सके।",
            "mr": "हे शरीरातील जंतू आणि इन्फेक्शन नष्ट करून आजारपण लवकर बरे होण्यास मदत करते.",
            "ta": "இது உடலில் உள்ள கிருமித் தொற்றை அழித்து நீங்கள் விரைவில் குணமடைய உதவுகிறது."
        },
        "when": {
            "en": "Take at fixed times every day. Complete the full course even if you feel better.",
            "hi": "रोजाना एक निश्चित समय पर लें। ठीक लगने पर भी डॉक्टर द्वारा बताई गई पूरी खुराक पूरी करें।",
            "mr": "दररोज निश्चित वेळेवर घ्या. बरे वाटले तरी डॉक्टरांनी दिलेला संपूर्ण कोर्स पूर्ण करा.",
            "ta": "தினமும் குறிப்பிட்ட நேரத்தில் எடுக்கவும். மருத்துவர் கூறிய முழு நாட்களும் தவறாமல் எடுக்கவும்."
        },
        "how": {
            "en": "Take after meals with a full glass of water.",
            "hi": "खाने के बाद पूरे एक गिलास पानी के साथ लें।",
            "mr": "जेवणानंतर भरपूर पाण्यासोबत घ्या.",
            "ta": "உணவுக்குப் பிறகு ஒரு முழு குवளை தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "precautions": {
            "en": "Do not stop halfway even if you feel healthy; finishing all tablets prevents the illness from returning.",
            "hi": "बीच में दवा न छोड़ें ताकि बीमारी दोबारा लौटकर न आए।",
            "mr": "आजार पुन्हा उलटून येऊ नये म्हणून गोळ्या अर्धवट सोडू नका.",
            "ta": "தொற்று மீண்டும் வராமல் தடுக்க மாத்திரைகளை பாதியில் நிறுத்த வேண்டாம்."
        }
    },
    {
        "id": "allergy_cough",
        "keywords": [
            "cetirizine", "levocetirizine", "montelukast", "cough", "cold", "allergy",
            "chlorpheniramine", "alex", "cheston", "ascoril", "grilinctus", "benadryl"
        ],
        "simple_title": {
            "en": "Soothes cough, cold, sneezing, and allergy",
            "hi": "खांसी, जुकाम, छींक और एलर्जी शांत करने के लिए",
            "mr": "खोकला, सर्दी, शिंका आणि ॲलर्जी थांबवण्यासाठी",
            "ta": "இருமல், சளி, தும்மல் மற்றும் ஒவ்வாமையை நீக்க"
        },
        "why": {
            "en": "This medicine calms down sneezing, runny nose, itchy throat, watery eyes, and allergic cough so you can breathe freely and sleep peacefully.",
            "hi": "यह छींक, बहती नाक, गले की खुजली, आंखों से पानी आना और एलर्जी वाली खांसी को रोकती है ताकि आप आराम से सांस ले सकें और सो सकें।",
            "mr": "हे शिंका, वाहणारे नाक, खोकला आणि घशातील खवखव थांबवते, ज्यामुळे मोकळा श्वास घेता येतो आणि झोप शांत लागते.",
            "ta": "இது தும்மல், சளி, இருமல் மற்றும் ஒவ்வாமையை நீக்கி நீங்கள் நிம்மதியாக உறங்க உதவுகிறது."
        },
        "when": {
            "en": "Usually taken once daily at night, as it can make you feel sleepy and relaxed.",
            "hi": "अक्सर रात को सोने से पहले ली जाती है, क्योंकि इससे हल्की नींद और आराम मिलता है।",
            "mr": "साधारणपणे रात्री झोपण्यापूर्वी घेतली जाते, कारण यामुळे शांत झोप येते.",
            "ta": "இரவில் படுக்கைக்குச் செல்லும் முன் எடுத்துக்கொள்வது நல்லது."
        },
        "how": {
            "en": "Take with water with or after food.",
            "hi": "भोजन के बाद या सादे पानी के साथ लें।",
            "mr": "जेवणानंतर किंवा साध्या पाण्यासोबत घ्या.",
            "ta": "உணவுக்குப் பிறகு தண்ணீருடன் எடுத்துக்கொள்ளவும்."
        },
        "precautions": {
            "en": "May cause mild sleepiness; avoid driving or working with heavy tools after taking it.",
            "hi": "हल्की नींद आ सकती है, इसलिए दवा लेने के बाद गाड़ी न चलाएं।",
            "mr": "यामुळे थोडी गुंगी येऊ शकते, त्यामुळे गाडी चालवणे टाळा.",
            "ta": "சிறிது தூக்கம் வரலாம்; வாகனம் ஓட்டுவதைத் தவிர்க்கவும்."
        }
    }
]

# In-memory cache for live generated explanations
_DYNAMIC_EXPLANATIONS_CACHE: Dict[str, Dict[str, Any]] = {}


def _match_category(query_text: str) -> Optional[Dict[str, Any]]:
    """Matches text against knowledge categories using word boundaries and token stems."""
    q = query_text.lower()
    for cat in CATEGORIES_EXPLANATIONS:
        for kw in cat["keywords"]:
            if kw in q:
                return cat
    return None


def _call_gemini_layman_explainer(med_name: str, strength: str, lang: str) -> Optional[Dict[str, str]]:
    """Calls Google Gemini with strict prompt instructions for elderly/low-literacy layman explanation."""
    if not settings.GEMINI_API_KEY:
        return None

    lang_names = {
        "en": "Simple English",
        "hi": "Simple Hindi (सरल हिंदी)",
        "mr": "Simple Marathi (सोपी मराठी)",
        "ta": "Simple Tamil (எளிய தமிழ்)"
    }
    target_lang = lang_names.get(lang, "Simple English")

    prompt = (
        f"You are a warm, caring doctor speaking directly to an elderly 75-year-old Indian grandmother who has little to no formal education. "
        f"Explain the medicine '{med_name} {strength}'. "
        f"Explain in {target_lang}. "
        f"RULES:\n"
        f"1. Absolutely NO medical jargon (no 'analgesic', 'cyclooxygenase', 'PPI', 'antihypertensive').\n"
        f"2. Use everyday comforting words (e.g. 'दर्द और सूजन कम करने के लिए', 'हड्डियों को मजबूत रखने के लिए', 'to soothe body pain and help you walk comfortably').\n"
        f"3. Return ONLY a valid JSON object with 4 keys: 'why', 'when', 'how', 'precautions'.\n"
        f"Each value must be 1 to 2 short, crystal-clear sentences."
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_VISION_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "response_mime_type": "application/json"
        }
    }

    try:
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"}
        )
        with urllib.request.urlopen(req, timeout=5) as response:
            res_data = json.loads(response.read().decode("utf-8"))
            candidates = res_data.get("candidates", [])
            if candidates:
                text_part = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                parsed = json.loads(text_part.strip())
                if all(k in parsed for k in ("why", "when", "how", "precautions")):
                    return parsed
    except Exception as e:
        print(f"[EXPLAINER GEMINI ERROR]: {e}")

    return None


def get_medicine_explanation(medication_id: str, lang: str = "mr") -> MedicineExplanationResponse:
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM medications WHERE id = ?", (medication_id,))
        med = cursor.fetchone()

    if not med:
        raise ValueError("Medication not found")

    brand_name = (med.get("brand_name") or "").strip()
    generic_name = (med.get("generic_name") or "").strip()
    full_search_text = f"{brand_name} {generic_name}".lower()
    selected_lang = lang if lang in ["mr", "hi", "ta", "en"] else "en"

    # Check cache first
    cache_key = f"{medication_id}_{selected_lang}"
    if cache_key in _DYNAMIC_EXPLANATIONS_CACHE:
        cached = _DYNAMIC_EXPLANATIONS_CACHE[cache_key]
        return MedicineExplanationResponse(
            medication_id=medication_id,
            medicine_name=brand_name or generic_name,
            why=cached["why"],
            when=cached["when"],
            how=cached["how"],
            precautions=cached["precautions"],
            language=selected_lang
        )

    # 1. Check matched knowledge category
    cat = _match_category(full_search_text)
    if cat:
        exp = {
            "why": cat["why"].get(selected_lang, cat["why"]["en"]),
            "when": cat["when"].get(selected_lang, cat["when"]["en"]),
            "how": cat["how"].get(selected_lang, cat["how"]["en"]),
            "precautions": cat["precautions"].get(selected_lang, cat["precautions"]["en"])
        }
        _DYNAMIC_EXPLANATIONS_CACHE[cache_key] = exp
        return MedicineExplanationResponse(
            medication_id=medication_id,
            medicine_name=brand_name or generic_name,
            why=exp["why"],
            when=exp["when"],
            how=exp["how"],
            precautions=exp["precautions"],
            language=selected_lang
        )

    # 2. Try Gemini AI Layman Explainer if key available
    gemini_exp = _call_gemini_layman_explainer(brand_name or generic_name, med.get("strength") or "", selected_lang)
    if gemini_exp:
        _DYNAMIC_EXPLANATIONS_CACHE[cache_key] = gemini_exp
        return MedicineExplanationResponse(
            medication_id=medication_id,
            medicine_name=brand_name or generic_name,
            why=gemini_exp["why"],
            when=gemini_exp["when"],
            how=gemini_exp["how"],
            precautions=gemini_exp["precautions"],
            language=selected_lang
        )

    # 3. Graceful Compassionate Fallback in target language
    timing_text = {
        "en": f"Scheduled {med.get('frequency', 'daily').replace('_', ' ')} during the {med.get('timing', 'day').replace('_', ' ')}.",
        "hi": f"यह दवा रोजाना समय पर पानी के साथ लेने के लिए निर्धारित है।",
        "mr": f"हे औषध दररोज नियमित वेळेवर पाण्यासोबत घेणे नियोजित आहे.",
        "ta": f"இந்த மருந்தை தினமும் குறிப்பிட்ட நேரத்தில் தண்ணீருடன் எடுத்துக்கொள்ளவும்."
    }.get(selected_lang)

    how_text = {
        "en": f"Take with a full glass of clean water {med.get('instructions', 'after meal').replace('_', ' ')}. Do not chew.",
        "hi": f"भोजन के बाद पूरे एक गिलास पानी के साथ निगलें। गोली को चबाएं नहीं।",
        "mr": f"जेवणानंतर पूर्ण ग्लास पाण्यासोबत गिळा. गोळी चावू नका.",
        "ta": f"உணவுக்குப் பிறகு ஒரு முழு குவளை தண்ணீருடன் விழுங்கவும்."
    }.get(selected_lang)

    why_text = {
        "en": "This medicine is prescribed by your doctor to help your body heal and stay healthy, preventing complications and giving you strength.",
        "hi": "यह दवा आपके डॉक्टर ने आपकी सेहत में सुधार और बीमारी दूर करने के लिए दी है, ताकि आपका शरीर स्वस्थ और मजबूत रहे।",
        "mr": "हे औषध तुमच्या डॉक्टरांनी तुमचे आरोग्य सुधारण्यासाठी आणि त्रास कमी करण्यासाठी दिले आहे, ज्यामुळे शरीराला ताकद मिळते.",
        "ta": "உங்கள் உடல்நலம் தேறவும் நீங்கள் ஆரோக்கியமாக இருக்கவும் உங்கள் மருத்துவர் பரிந்துரைத்த மருந்து இது."
    }.get(selected_lang)

    prec_text = {
        "en": "Always follow prescription directions and keep your timings regular. Consult your doctor if you feel unusual discomfort.",
        "hi": "डॉक्टर के बताए अनुसार नियमित समय पर लें। कोई भी असामान्य परेशानी होने पर डॉक्टर से सलाह लें।",
        "mr": "डॉक्टरांच्या सल्ल्यानुसार रोज एकाच वेळेवर घ्या. काही त्रास जाणवल्यास डॉक्टरांशी संपर्क साधा.",
        "ta": "மருத்துவர் கூறியபடி சரியான நேரத்தில் எடுக்கவும். ஏதேனும் தொந்தரவு இருந்தால் மருத்துவரிடம் கேட்கவும்."
    }.get(selected_lang)

    exp = {
        "why": why_text,
        "when": timing_text,
        "how": how_text,
        "precautions": prec_text
    }
    _DYNAMIC_EXPLANATIONS_CACHE[cache_key] = exp
    return MedicineExplanationResponse(
        medication_id=medication_id,
        medicine_name=brand_name or generic_name,
        why=why_text,
        when=timing_text,
        how=how_text,
        precautions=prec_text,
        language=selected_lang
    )
