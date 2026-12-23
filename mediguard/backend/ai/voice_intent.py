import re
import json
import urllib.request
from typing import Dict, Any, Tuple, Optional
from backend.services.schedule_service import get_today_schedule, confirm_dose
from backend.services.adherence_service import calculate_adherence
from backend.services.risk_score_service import calculate_risk_score
from backend.services.medication_card_service import get_emergency_medication_card
from backend.data.translations import get_text
from backend.database import get_db
from backend.config import settings

def detect_language(text: str, default_lang: str = "mr") -> str:
    if any("\u0b80" <= char <= "\u0bff" for char in text):
        return "ta"
    # Check for Devanagari characters
    devanagari = any('\u0900' <= char <= '\u097F' for char in text)
    if not devanagari:
        return "en"
    
    # Simple Marathi keyword hints vs Hindi
    marathi_markers = ["माझी", "पुढची", "औषध", "घेतले", "आहे", "कधी", "कशासाठी", "ताई", "नाही", "होय", "नमस्कार", "घ्या"]
    text_lower = text.lower()
    if any(marker in text_lower for marker in marathi_markers):
        return "mr"
    
    hindi_markers = ["मेरी", "अगली", "दवा", "ली", "कब", "क्यूँ", "है", "नमस्ते", "खुराक"]
    if any(marker in text_lower for marker in hindi_markers):
        return "hi"
        
    return default_lang

def classify_intent(text: str) -> str:
    t = text.lower().strip()

    # Safety: check if user asks to change dose / double dose / stop medication
    if any(w in t for w in ["two tablets", "double", "triple", "increase dose", "take 2", "2 tablets", "stop this medicine", "change the dose", "change dose", "दोन गोळ्या", "डोस वाढवू", "डोस बदलू", "औषध बंद करू", "दोन गोळी", "दो गोली", "डबल", "दवा बंद", "खुराक बदल", "இரண்டு மாத்திரை", "மருந்தை நிறுத்து", "அளவை மாற்று"]):
        return "DOSE_CHANGE_UNSAFE"

    # Confirm dose
    if any(w in t for w in ["took it", "taken", "have taken", "already took", "did take", "मी औषध घेतले", "औषध घेतले", "घेतले", "होय", "हो", "मैंने ले ली", "ले ली", "खा ली", "दवा ली", "மருந்தை எடுத்துவிட்டேன்", "மருந்து எடுத்தேன்"]):
        return "CONFIRM_DOSE"

    # Emergency Medication Card
    if any(w in t for w in ["medication card", "emergency card", "show my card", "medical card", "औषध कार्ड", "इमर्जन्सी कार्ड", "दवा कार्ड", "அவசர அட்டை", "மருந்து அட்டை"]):
        return "MEDICATION_CARD"

    # Safety Score
    if any(w in t for w in ["safety score", "score change", "why did my safety", "सुरक्षा स्कोअर", "सुरक्षा स्कोर", "பாதுகாப்பு மதிப்பெண்"]):
        return "SAFETY_SCORE"

    # Next medicine
    if any(w in t for w in ["next medicine", "take now", "what do i take", "which medicine", "पुढची औषध", "पुढील औषध", "आत्ताचे औषध", "काय घेऊ", "अगली दवा", "अभी क्या लूँ", "कौन सी दवा", "அடுத்த மருந்து", "எந்த மருந்து", "இப்போது என்ன மருந்து"]):
        return "NEXT_MEDICINE"

    # Today's medicines
    if any(w in t for w in ["today", "all medicines", "schedule", "आजची औषधे", "सर्व औषधे", "आज की दवाएं", "आज का", "இன்றைய மருந்துகள்"]):
        return "TODAY_MEDICINES"

    # Timing
    if any(w in t for w in ["when", "time", "कधी", "वेळ", "कब", "समय", "எப்போது", "என்ன நேரம்"]):
        return "MEDICINE_TIME"

    # Purpose
    if any(w in t for w in ["why", "purpose", "what for", "कशासाठी", "कारण", "क्यों", "किसलिए", "எதற்காக"]):
        return "MEDICINE_PURPOSE"

    # Adherence
    if any(w in t for w in ["adherence", "percentage", "score", "streak", "पालन", "टक्केवारी", "स्कोर", "प्रतिशत", "மருந்து ஒழுங்கு", "சதவீதம்"]):
        return "ADHERENCE"

    # Symptoms / Feeling unwell
    if any(w in t for w in ["dizzy", "dizziness", "feeling dizzy", "nauseous", "nausea", "headache", "vomiting", "stomach pain", "feeling sick", "चक्कर", "मळमळ", "डोकेदुखी", "उलटी", "पोटात दुखत", "घबराहट", "सरदर्द", "தலைச்சுற்றல்", "குமட்டல்", "தலைவலி", "வாந்தி"]):
        return "SYMPTOM_REPORT"

    # Call caregiver
    if any(w in t for w in ["call", "caregiver", "rahul", "phone", "फोन", "राहुल", "कॉल", "பராமரிப்பாளரை அழை", "தொலைபேசி"]):
        return "CALL_CAREGIVER"


    return "UNKNOWN"


def generate_open_conversational_response(query: str, lang: str, patient_id: str) -> str:
    """
    Intelligently answers ANY conversational question or health inquiry the user asks,
    utilizing patient context, active medications, conditions, and clinical intelligence.
    """
    q_clean = query.strip()
    q_lower = q_clean.lower()

    # 1. Fetch patient context
    patient_name = "Patient"
    conditions = []
    allergies = []
    medications_list = []

    with get_db() as conn:
        cursor = conn.cursor()
        p_row = cursor.execute("SELECT name, conditions, allergies FROM patient_profiles WHERE id = ?", (patient_id,)).fetchone()
        if p_row:
            patient_name = p_row["name"] or "Patient"
            try:
                conditions = json.loads(p_row["conditions"] or "[]")
                allergies = json.loads(p_row["allergies"] or "[]")
            except Exception:
                pass

        med_rows = cursor.execute("""
            SELECT brand_name, generic_name, strength, timing, instructions, purpose, side_effects, precautions
            FROM medications
            WHERE patient_id = ? AND status = 'active'
        """, (patient_id,)).fetchall()
        medications_list = [dict(r) for r in med_rows]

    med_summary = ", ".join([f"{m['brand_name']} ({m['generic_name']} {m['strength']})" for m in medications_list])

    # 2. Try Google Gemini if configured
    if settings.GEMINI_API_KEY:
        try:
            lang_label = {"en": "English", "hi": "Hindi", "mr": "Marathi", "ta": "Tamil"}.get(lang, "English")
            prompt = (
                f"You are MediGuard AI, a compassionate clinical voice assistant for {patient_name}.\n"
                f"Active medications: {med_summary or 'None'}.\n"
                f"Allergies: {', '.join(allergies) if allergies else 'None'}.\n"
                f"Conditions: {', '.join(conditions) if conditions else 'General'}.\n\n"
                f"Patient asked: \"{q_clean}\"\n\n"
                f"INSTRUCTIONS:\n"
                f"1. Answer concisely in 2 to 3 natural, spoken sentences directly addressing their question.\n"
                f"2. Provide accurate, safe medical advice and reassure the patient.\n"
                f"3. Respond completely in {lang_label}.\n"
                f"4. Do NOT use markdown asterisks or bullet points since this will be read aloud via voice speech."
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_VISION_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            payload = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.3, "maxOutputTokens": 180}
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req, timeout=4) as response:
                res_data = json.loads(response.read().decode("utf-8"))
                candidates = res_data.get("candidates", [])
                if candidates:
                    reply = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
                    if reply:
                        # Clean markdown asterisks
                        return reply.replace("*", "").replace("#", "").strip()
        except Exception:
            pass

    # 3. Intelligent Local Clinical & Conversational Engine (Offline / Instant fallback)
    # A. Specific check for Moxilife Duo / Amoxicillin / Antibiotics
    if any(w in q_lower for w in ["moxilife", "augmentin", "amoxyclav", "amoxicillin", "antibiotic", "एंटीबायोटिक", "अँटिबायोटिक"]):
        if lang == "mr":
            return "मोक्सीलाइफ ड्युओ ६२५ हे अँटीबायोटिक औषध आहे जे जिवाणू संसर्ग बरा करण्यासाठी दिले जाते. हे औषध पोटात त्रास होऊ नये म्हणून जेवणानंतर घ्या आणि डॉक्टरांनी सांगितलेला संपूर्ण कोर्स पूर्ण करा."
        elif lang == "hi":
            return "मोक्सिलाइफ डुओ ६२५ एक एंटीबायोटिक दवा है जो जीवाणु संक्रमण के इलाज के लिए है। पेट की खराबी से बचने के लिए इसे भोजन के बाद लें और इसका पूरा कोर्स अवश्य समाप्त करें।"
        elif lang == "ta":
            return "மோக்ஸிலைஃப் டியோ 625 என்பது பாக்டீரியா தொற்றுக்கான நுண்ணுயிர் எதிர்ப்பி மருந்து. வயிற்று உபாதையைத் தவிர்க்க உணவுக்குப் பிறகு உட்கொள்ளவும்."
        else:
            return "Moxilife Duo 625 is an antibiotic containing Amoxicillin and Clavulanate used to treat bacterial infections. Please take it after a meal to prevent stomach upset, and complete the full prescribed course."

    # B. Specific check for Metformin / Glycomet / Blood sugar / Diabetes
    if any(w in q_lower for w in ["metformin", "glycomet", "sugar", "diabetes", "डायबिटीज", "मधुमेह", "साखर"]):
        if lang == "mr":
            return "ग्लुकोमेट (मेटफॉर्मिन) रक्तातील साखरेचे प्रमाण नियंत्रित ठेवण्यास मदत करते. मळमळ किंवा पोटात अस्वस्थता टाळण्यासाठी हे नेहमी जेवणासोबत किंवा जेवणानंतर लगेच घ्या."
        elif lang == "hi":
            return "ग्लाइकोमेट (मेटफॉर्मिन) आपके रक्त शर्करा के स्तर को नियंत्रित करने में मदद करता है। पेट की परेशानी से बचने के लिए इसे हमेशा भोजन के साथ या तुरंत बाद लें।"
        elif lang == "ta":
            return "மெட்ஃபோர்மின் இரத்த சர்க்கரை அளவை சீராக வைத்திருக்க உதவுகிறது. உணவோடு அல்லது உணவுக்குப் பின் எடுத்துக் கொள்ளுங்கள்."
        else:
            return "Glycomet (Metformin) helps control your blood glucose levels. Always take it with or immediately after meals to avoid nausea and digestive discomfort."

    # C. Specific check for Amlodipine / Amlong / Blood pressure / BP
    if any(w in q_lower for w in ["amlong", "amlodipine", "bp", "blood pressure", "रक्तदाब", "बीपी", "रक्तचाप"]):
        if lang == "mr":
            return "अॅमलॉन्ग (अॅम्लोडिपाइन) तुमच्या रक्तवाहिन्या शिथिल करून रक्तदाब सामान्य ठेवण्यास मदत करते. हे दररोज सकाळी एकाच ठराविक वेळेस पाण्यासोबत घ्या."
        elif lang == "hi":
            return "एमलॉन्ग (एम्लोडिपिन) रक्तचाप को सामान्य रखने में मदद करती है। इसे रोजाना सुबह एक ही निश्चित समय पर पानी के साथ लें।"
        elif lang == "ta":
            return "ஆம்லோடிபைன் உங்கள் இரத்த அழுத்தத்தை சீராக வைக்க உதவுகிறது. தினமும் காலையில் குறிப்பிட்ட நேரத்தில் எடுத்துக் கொள்ளுங்கள்."
        else:
            return "Amlong (Amlodipine) helps relax your blood vessels to maintain normal blood pressure. Take it consistently once daily in the morning with a glass of water."

    # D. Specific check for Atorvastatin / Atorva / Cholesterol / Heart
    if any(w in q_lower for w in ["atorva", "atorvastatin", "cholesterol", "हृदय", "कोलेस्ट्रॉल"]):
        if lang == "mr":
            return "अटोरव्हा (अटोरव्हास्टॅटिन) शरीरातील वाईट कोलेस्टेरॉल कमी करून हृदयाचे संरक्षण करते. यकृतामध्ये कोलेस्टेरॉल निर्मिती रात्री जास्त होत असल्याने हे रात्री झोपताना घेणे सर्वोत्तम ठरते."
        elif lang == "hi":
            return "एटोरवा (एटोरवास्टेटिन) खराब कोलेस्ट्रॉल को कम करके आपके दिल की रक्षा करती है। इसे रात को सोने से पहले लेना सबसे अच्छा होता है।"
        elif lang == "ta":
            return "அடோர்வா கொலஸ்ட்ராலை குறைத்து இதயத்தை பாதுகாக்கிறது. இரவில் உறங்குவதற்கு முன் எடுத்துக்கொள்வது நல்லது."
        else:
            return "Atorva (Atorvastatin) lowers LDL cholesterol and protects your heart. It is best taken at night before bed because cholesterol synthesis peaks overnight."

    # E. Specific check for Dolo / Paracetamol / Fever / Headache / Pain
    if any(w in q_lower for w in ["dolo", "paracetamol", "fever", "pain", "ताप", "ताप", "डोकेदुखी", "दर्द", "बुखार", "सरदर्द"]):
        if lang == "mr":
            return "डोलो ६५० (पॅरासिटामॉल) ताप आणि अंगदुखीपासून आराम देते. हे औषध आवश्यकतेनुसार जेवणानंतर घ्यावे आणि दोन डोसमध्ये किमान ६ तासांचे अंतर ठेवावे."
        elif lang == "hi":
            return "डोलो ६५० (पैरासिटामोल) बुखार और बदन दर्द से राहत देती है। इसे जरूरत पड़ने पर भोजन के बाद लें और खुराक के बीच कम से कम ६ घंटे का अंतर रखें।"
        elif lang == "ta":
            return "டோலோ 650 காய்ச்சல் மற்றும் தலைவலிக்கு உடனடி நிவாரணம் அளிக்கும். இரண்டு அளவுகளுக்கு இடையில் 6 மணி நேர இடைவெளி இருக்க வேண்டும்."
        else:
            return "Dolo 650 (Paracetamol) provides relief from fever and body aches. Take it after food as needed, and ensure at least a 6-hour gap between doses."

    # F. Food, Milk, Empty stomach questions
    if any(w in q_lower for w in ["milk", "food", "eat", "water", "empty stomach", "दूध", "खाना", "जेवण", "पाणी", "खाली पेट", "भोजन", "உணவு", "பால்"]):
        if lang == "mr":
            return "तुमची बहुतेक औषधे (जसे की मेटफॉर्मिन आणि मोक्सीलाइफ) जेवणानंतर घेणे सर्वात सुरक्षित आहे. हे भरपूर पाण्यासोबत घ्या, आणि जर दुधासोबत घेण्याबद्दल डॉक्टरांनी सांगितले नसेल तर साधे पाणी वापरा."
        elif lang == "hi":
            return "आपकी अधिकांश दवाएं (जैसे मेटफॉर्मिन और मोक्सिलाइफ) भोजन के बाद लेना सबसे सुरक्षित है। इन्हें एक गिलास सादे पानी के साथ लें।"
        elif lang == "ta":
            return "பெரும்பாலான மருந்துகளை உணவுக்குப் பிறகு தண்ணீருடன் உட்கொள்வது நல்லது."
        else:
            return "Most of your scheduled medications (such as Metformin and Moxilife Duo) should be taken after meals with a glass of water to avoid stomach upset."

    # G. Missed dose questions
    if any(w in q_lower for w in ["miss", "forgot", "भूल", "विसर", "चुक", "தவற"]):
        if lang == "mr":
            return "जर तुम्ही डोस विसरला असाल तर आठवताच तो घ्या. परंतु पुढील डोसची वेळ जवळ आली असल्यास तो सोडून द्या; कधीही एकाच वेळी दोन गोळ्या एकत्र घेऊ नका."
        elif lang == "hi":
            return "यदि आप खुराक भूल गए हैं, तो याद आते ही ले लें। लेकिन यदि अगली खुराक का समय करीब है, तो छूटी हुई खुराक छोड़ दें। कभी भी दोहरी खुराक न लें।"
        elif lang == "ta":
            return "மருந்தை மறந்திருந்தால் நினைவுக்கு வந்தவுடன் உட்கொள்ளவும். அடுத்த வேளைக்கு அருகிலிருந்தால் இரட்டை டோஸ் எடுக்க வேண்டாம்."
        else:
            return "If you miss a dose, take it as soon as you remember. However, if it is close to your next scheduled time, skip the missed dose. Never take two doses together."

    # H. Greetings & Friendly Conversation
    if any(w in q_lower for w in ["hello", "hi", "how are you", "who are you", "thank", "नमस्ते", "नमस्कार", "कसे आहात", "धन्यवाद", "வணக்கம்"]):
        if lang == "mr":
            return f"नमस्कार {patient_name}! मी तुमचा मेडीगार्ड आरोग्य सोबती आहे. तुम्ही कोणत्याही औषधाबद्दल, आहाराबद्दल किंवा आरोग्याबद्दल मला विचारू शकता. आज तुम्हाला कसे वाटत आहे?"
        elif lang == "hi":
            return f"नमस्ते {patient_name}! मैं आपका मेडीगार्ड स्वास्थ्य साथी हूँ। आप मुझसे अपनी दवाओं, दिनचर्या या सेहत के बारे में कुछ भी पूछ सकते हैं। आज आपकी तबीयत कैसी है?"
        elif lang == "ta":
            return f"வணக்கம் {patient_name}! உங்கள் மருந்து மற்றும் ஆரோக்கியம் பற்றி எதையும் என்னிடம் கேட்கலாம். இன்று உங்கள் உடல்நலம் எப்படி உள்ளது?"
        else:
            return f"Hello {patient_name}! I am your MediGuard health companion. You can ask me anything about your medicines, doses, food tips, or daily wellness. How are you feeling today?"

    # I. General health advice / tips
    if any(w in q_lower for w in ["tip", "health", "diet", "water", "exercise", "सल्ला", "आरोग्य", "टिप", "व्यायाम", "सेहत", "सुझाव"]):
        if lang == "mr":
            return "दररोज भरपूर पाणी प्या, हलका व्यायाम किंवा चालणे ठेवा, आणि वेळेवर औषधे घ्या. नियमित दिनचर्या ठेवल्याने तुमचा रक्तदाब आणि साखर नियंत्रणात राहते."
        elif lang == "hi":
            return "भरपूर पानी पिएं, हल्का टहलना जारी रखें और समय पर दवाएं लें। एक नियमित दिनचर्या आपके रक्तचाप और शुगर को संतुलित रखने में मदद करती है।"
        elif lang == "ta":
            return "நிறைய தண்ணீர் குடியுங்கள், மிதமான நடைப்பயிற்சி செய்யுங்கள் மற்றும் சரியான நேரத்தில் மருந்துகளை உட்கொள்ளுங்கள்."
        else:
            return "Stay well hydrated with plenty of water, engage in gentle daily walking, and keep to your scheduled medication timings for optimal heart and metabolic health."

    # J. Default open-ended empathetic guidance
    if lang == "mr":
        return f"तुमच्या सुरक्षिततेसाठी, मी तुमच्या नियोजित औषधांची नोंद ठेवत आहे ({med_summary[:60] if med_summary else 'नियमित औषधे'}). याबद्दल कोणताही प्रश्न असल्यास मला नक्की विचारा!"
    elif lang == "hi":
        return f"आपकी सुरक्षा के लिए, मैं आपकी दवाओं की निगरानी कर रहा हूँ ({med_summary[:60] if med_summary else 'निर्धारित दवाएं'})। आप अपनी दवाओं या सेहत के बारे में कुछ भी पूछ सकते हैं।"
    elif lang == "ta":
        return f"உங்கள் மருந்து அட்டவணை மற்றும் ஆரோக்கியம் குறித்து எந்த கேள்வியையும் நீங்கள் என்னிடம் கேட்கலாம்."
    else:
        return f"I'm keeping track of your prescribed medicines ({med_summary[:65] if med_summary else 'active prescription'}). Feel free to ask me anything about how to take them, side effects, or daily care!"


def process_voice_query(query: str, client_lang: str = "mr", patient_id: str = "patient_sharma_001") -> Dict[str, Any]:
    lang = detect_language(query, default_lang=client_lang)
    intent = classify_intent(query)
    today_sched = get_today_schedule(patient_id)

    action_taken = None
    payload = {}

    if intent == "DOSE_CHANGE_UNSAFE":
        if lang == "ta":
            resp = "மருந்தின் அளவை நான் மாற்றவோ பரிந்துரைக்கவோ முடியாது. உங்கள் மருத்துவர் அல்லது மருந்தாளரின் அறிவுரையைப் பின்பற்றவும்."
        elif lang == "mr":
            resp = "मी औषधाचा डोस ठरवू किंवा बदलू शकत नाही. कृपया डॉक्टरांच्या सल्ल्यानुसारच औषध घ्या आणि डॉक्टरांशी संपर्क साधा."
        elif lang == "hi":
            resp = "मैं दवा की खुराक में बदलाव की सलाह नहीं दे सकता। कृपया अपने डॉक्टर या फार्मासिस्ट के निर्देश का ही पालन करें।"
        else:
            resp = "I can't determine or modify a dose change. Please follow your prescription strictly and consult your doctor or pharmacist."
        return {
            "intent": intent,
            "response_text": resp,
            "action_taken": None,
            "payload": {},
            "speak_text": resp,
            "language": lang
        }

    elif intent == "CONFIRM_DOSE":
        # Find next pending dose or most recent pending dose
        next_dose = today_sched.next_dose
        if next_dose:
            confirm_res = confirm_dose(next_dose.id, recorded_by="voice")
            action_taken = "dose_confirmed"
            payload = {"dose_id": next_dose.id, "medicine_name": next_dose.medicine_name}

            if lang == "ta":
                resp = f"சரி. {next_dose.medicine_name} மருந்தை எடுத்ததாகப் பதிவு செய்துள்ளேன்."
            elif lang == "mr":
                resp = f"ठीक आहे. तुमचे {next_dose.medicine_name} औषध घेतल्याची नोंद झाली आहे."
            elif lang == "hi":
                resp = f"ठीक है। आपकी {next_dose.medicine_name} दवा ले ली गई दर्ज कर ली गई है।"
            else:
                resp = f"Okay. Your {next_dose.medicine_name} has been recorded as taken."
        else:
            if lang == "ta":
                resp = "இப்போது எடுக்க வேண்டிய மருந்து இல்லை. இன்றைய திட்டமிட்ட மருந்துகள் முடிந்துவிட்டன."
            elif lang == "mr":
                resp = "सध्या कोणतीही औषध बाकी नाही. तुमची सर्व औषधे आधीच घेतली आहेत!"
            elif lang == "hi":
                resp = "अभी के लिए कोई दवा बाकी नहीं है। आपने अपनी सभी दवाएं पहले ही ले ली हैं!"
            else:
                resp = "All scheduled medicines have already been taken. Great job!"

    elif intent == "NEXT_MEDICINE":
        next_dose = today_sched.next_dose
        if next_dose:
            instruction_text = get_text(f"instruction_{next_dose.meal_relation}", lang=lang)
            if lang == "ta":
                time_ta = "காலையில்" if next_dose.time_of_day == "morning" else "இரவில்"
                resp = f"உங்கள் அடுத்த மருந்து {next_dose.medicine_name} {next_dose.strength}. இதை {time_ta} {instruction_text} எடுத்துக்கொள்ளவும்."
            elif lang == "mr":
                time_mr = "सकाळी" if next_dose.time_of_day == "morning" else "रात्री"
                resp = f"तुमचे पुढील औषध {next_dose.medicine_name} {next_dose.strength} आहे. हे {time_mr} {instruction_text} घ्यायचे आहे."
            elif lang == "hi":
                time_hi = "सुबह" if next_dose.time_of_day == "morning" else "रात को"
                resp = f"आपकी अगली दवा {next_dose.medicine_name} {next_dose.strength} है। इसे {time_hi} {instruction_text} लेना है।"
            else:
                resp = f"Your next scheduled medicine is {next_dose.medicine_name} {next_dose.strength} {next_dose.time_of_day} {instruction_text}."
            payload = {"dose": next_dose.model_dump()}
        else:
            if lang == "ta":
                resp = "இன்றைய திட்டமிட்ட மருந்துகள் அனைத்தும் முடிந்துவிட்டன."
            elif lang == "mr":
                resp = "आजची सर्व नियोजित औषधे पूर्ण झाली आहेत."
            elif lang == "hi":
                resp = "आज की सभी निर्धारित दवाएं पूरी हो चुकी हैं।"
            else:
                resp = "All scheduled medicines for today have been completed."

    elif intent == "TODAY_MEDICINES":
        morning_names = [d.medicine_name for d in today_sched.morning]
        night_names = [d.medicine_name for d in today_sched.night]
        
        if lang == "ta":
            resp = f"இந்த வாரம் உங்கள் மருந்து ஒழுங்கு {pct} சதவீதம்."
        elif lang == "mr":
            resp = f"आज सकाळी: {', '.join(morning_names)}. रात्री: {', '.join(night_names)}."
        elif lang == "hi":
            resp = f"आज सुबह: {', '.join(morning_names)}। रात को: {', '.join(night_names)}।"
        else:
            resp = f"Today in the morning: {', '.join(morning_names)}. Tonight: {', '.join(night_names)}."

    elif intent == "ADHERENCE":
        adh = calculate_adherence(patient_id)
        pct = int(adh.weekly_percentage)
        if lang == "ta":
            resp = "உங்கள் பராமரிப்பாளரைத் தொடர்புகொள்ள முயற்சிக்கிறோம்."
        elif lang == "mr":
            resp = f"या आठवड्यात तुमचे औषध पालन {pct} टक्के आहे. उत्तम चालू आहे!"
        elif lang == "hi":
            resp = f"इस सप्ताह आपका दवा नियम पालन {pct} प्रतिशत है। बहुत अच्छा!"
        else:
            resp = f"Your adherence rate this week is {pct} percent. Excellent consistency!"

    elif intent == "CALL_CAREGIVER":
        if lang == "ta":
            resp = f"உங்கள் அறிகுறி ({symptom_detected}) பதிவு செய்யப்பட்டது. ஓய்வெடுக்கவும். அறிகுறிகள் கடுமையாக இருந்தால் உடனே மருத்துவரை அணுகவும்."
        elif lang == "mr":
            resp = "राहुल शर्मा यांना संपर्क साधत आहोत. फोन: +91 98220 12345."
        elif lang == "hi":
            resp = "राहुल शर्मा को संपर्क किया जा रहा है। फ़ोन: +91 98220 12345."
        else:
            resp = "Connecting with caregiver Rahul Sharma at +91 98220 12345."
        action_taken = "call_caregiver"

    elif intent == "SYMPTOM_REPORT":
        from backend.services.symptom_service import report_symptom
        from backend.models.schemas import SymptomReportRequest

        symptom_detected = "Dizziness"
        if any(w in query.lower() for w in ["nausea", "nauseous", "मळमळ"]):
            symptom_detected = "Nausea"
        elif any(w in query.lower() for w in ["headache", "डोकेदुखी", "सरदर्द"]):
            symptom_detected = "Headache"

        symptom_res = report_symptom(
            SymptomReportRequest(
                symptom=symptom_detected,
                severity="moderate",
                relation_to_timing="Reported verbally via voice assistant",
                notes="Patient reported symptom verbally via Voice Assistant"
            ),
            patient_id=patient_id
        )

        action_taken = "symptom_logged"
        payload = {"symptom": symptom_detected, "report_id": symptom_res.id}

        if lang == "ta":
            resp = f"உங்கள் மருந்து பாதுகாப்பு மதிப்பெண் 100-க்கு {risk_data.score}."
        elif lang == "mr":
            resp = f"तुमचे लक्षण ({symptom_detected}) नोंदवले गेले आहे. कृपया शांत बसा आणि विश्रांती घ्या. त्रास जास्त असल्यास तात्काळ डॉक्टरांशी संपर्क साधा."
        elif lang == "hi":
            resp = f"आपका लक्षण ({symptom_detected}) दर्ज कर लिया गया है। कृपया आराम करें। यदि बेचैनी अधिक है, तो तुरंत डॉक्टर से परामर्श लें।"
        else:
            resp = f"I have recorded that you are experiencing {symptom_detected}. Please sit down safely and rest. If symptoms are severe or persist, contact your doctor or emergency services."


    elif intent == "SAFETY_SCORE":
        risk_data = calculate_risk_score(patient_id)
        action_taken = "show_safety_score"
        payload = {"score": risk_data.score, "label": risk_data.label, "reasons": risk_data.reasons}
        if lang == "ta":
            resp = f"உங்கள் அவசர மருந்து அட்டையில் {med_count} மருந்துகள் உள்ளன: {med_names}. ஒவ்வாமைகள்: {allergies_str}."
        elif lang == "mr":
            resp = f"तुमचा औषध सुरक्षा स्कोर १०० पैकी {risk_data.score} आहे. श्रेणी: {risk_data.label}."
        elif lang == "hi":
            resp = f"आपका दवा सुरक्षा स्कोर १०० में से {risk_data.score} है। श्रेणी: {risk_data.label}।"
        else:
            resp = f"Your Medication Safety Score is {risk_data.score} out of 100. Current status is {risk_data.label}."

    elif intent == "MEDICATION_CARD":
        card_data = get_emergency_medication_card(patient_id)
        action_taken = "show_medication_card"
        payload = {"card": card_data.model_dump()}
        med_count = len(card_data.active_medications)
        med_names = ", ".join([m.name for m in card_data.active_medications[:3]])
        allergies_str = ", ".join(card_data.allergies) if card_data.allergies else "None reported"
        if lang == "ta":
            resp = "மருந்து அட்டவணை, அடுத்த மருந்து அல்லது எடுத்த மருந்தைப் பதிவு செய்ய நான் உதவுகிறேன். 'எனது அடுத்த மருந்து எது?' என்று கேளுங்கள்."
        elif lang == "mr":
            resp = f"तुमच्या आणीबाणी कार्डवर {med_count} औषधे आहेत: {med_names}. ॲलर्जी: {allergies_str}."
        elif lang == "hi":
            resp = f"आपके आपातकालीन कार्ड पर {med_count} दवाएं हैं: {med_names}। एलर्जी: {allergies_str}।"
        else:
            resp = f"Your emergency medication card lists {med_count} active medicines including {med_names}. Allergies: {allergies_str}."

    else:
        # Open-ended conversational query: answer ANY health, medication, symptom, or general query
        resp = generate_open_conversational_response(query, lang, patient_id)
        action_taken = "conversational_ai_answered"

    return {
        "intent": intent if intent != "UNKNOWN" else "OPEN_CONVERSATION",
        "response_text": resp,
        "action_taken": action_taken,
        "payload": payload,
        "speak_text": resp,
        "language": lang
    }
