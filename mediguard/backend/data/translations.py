"""
MediGuard AI - Centralized Multilingual Translation Catalog
Languages: English ('en'), Hindi ('hi'), Marathi ('mr'), Tamil ('ta')
Canonical medication names remain untranslated.
"""

TRANSLATIONS = {
    "en": {
        "app_title": "MediGuard AI",
        "tagline": "Understand. Remember. Stay Safe. Stay Connected.",
        "subtitle": "Personalized Medication Safety, Adherence & Caregiver Support",
        "greeting": "Good morning, Mrs. Sharma",
        "senior_greeting": "Good Morning, Mrs. Sharma",
        "your_medicine_now": "YOUR MEDICINE NOW",
        "next_medicine": "Next Scheduled Medicine",
        "no_pending_medicine": "All scheduled medicines taken for now. Great job!",
        "take_now": "I TOOK IT",
        "hear_instructions": "HEAR INSTRUCTIONS",
        "talk_to_assistant": "TALK TO MEDIGUARD",
        "take_action_recorded": "Medication recorded successfully.",
        
        # Meal instructions
        "instruction_after_meal": "After meal",
        "instruction_before_meal": "Before meal",
        "instruction_with_meal": "With food",
        "instruction_with_water": "With a full glass of water",
        "instruction_empty_stomach": "On an empty stomach",
        
        # Times of day
        "morning": "Morning",
        "afternoon": "Afternoon",
        "night": "Night",
        
        # Status
        "status_pending": "Pending",
        "status_taken": "Taken",
        "status_missed": "Missed",
        "status_snoozed": "Snoozed",
        
        # Safety
        "safety_title": "Medication Safety",
        "safety_all_clear": "All safety screenings passed. No critical conflicts identified.",
        "safety_issues_found": "potential issue requires review",
        "safety_disclaimer": "MediGuard AI provides medication organization, adherence support, information, and potential-risk screening. It does not diagnose conditions, prescribe medicines, or independently change prescribed doses. Discuss potential issues with your doctor or pharmacist.",
        "safety_action_consult": "Discuss this potential issue with your doctor or pharmacist.",
        
        # Adherence
        "adherence_today": "Today's Adherence",
        "adherence_weekly": "Weekly Adherence",
        "adherence_monthly": "Monthly Adherence",
        "expected_doses": "Expected Doses",
        "taken_doses": "Taken",
        "missed_doses": "Missed",
        "pattern_evening_miss": "Your evening medicines are being missed more frequently.",
        "pattern_evening_suggest": "Would you like stronger evening reminders or a reminder call to Rahul?",
        
        # Caregiver
        "caregiver_dashboard": "Caregiver Portal",
        "caregiver_connected": "Rahul Sharma (Son)",
        "caregiver_consent_adherence": "Adherence status",
        "caregiver_consent_missed": "Missed-dose alerts",
        "caregiver_consent_safety": "Medication safety alerts",
        "caregiver_consent_records": "Full medical records",
        "caregiver_alert_missed": "Mrs. Sharma's evening medication has not been confirmed.",
        
        # Voice
        "voice_listening": "Listening... Speak now",
        "voice_next_is": "Your next scheduled medicine is {name} {strength} {instruction}.",
        "voice_dose_recorded": "Okay. Your medicine has been recorded.",
        "voice_unsafe_dose": "I cannot recommend or modify dosage. Please follow your doctor's prescription strictly and consult your doctor or pharmacist.",
        "voice_adherence_status": "Your medication adherence this week is {percentage} percent.",
        "voice_help": "You can ask: 'What medicine do I take now?', 'Did I take my morning medicine?', or say 'I took it'."
    },
    
    "hi": {
        "app_title": "मेडिगार्ड एआई",
        "tagline": "समझें। याद रखें। सुरक्षित रहें। जुड़े रहें।",
        "subtitle": "व्यक्तिगत दवा सुरक्षा, नियम पालन और देखभालकर्ता सहयोग",
        "greeting": "नमस्ते, श्रीमती शर्मा जी",
        "senior_greeting": "शुभ प्रभात, श्रीमती शर्मा जी",
        "your_medicine_now": "आपकी अभी की दवा",
        "next_medicine": "अगली निर्धारित दवा",
        "no_pending_medicine": "अभी के लिए सभी दवाएं ली जा चुकी हैं। बहुत बढ़िया!",
        "take_now": "मैंने ले ली",
        "hear_instructions": "निर्देश सुनें",
        "talk_to_assistant": "मेडिगार्ड से बात करें",
        "take_action_recorded": "दवा सफलतापूर्वक दर्ज कर ली गई है।",
        
        # Meal instructions
        "instruction_after_meal": "भोजन के बाद",
        "instruction_before_meal": "भोजन से पहले",
        "instruction_with_meal": "भोजन के साथ",
        "instruction_with_water": "भरपूर पानी के साथ",
        "instruction_empty_stomach": "खाली पेट",
        
        # Times of day
        "morning": "सुबह",
        "afternoon": "दोपहर",
        "night": "रात",
        
        # Status
        "status_pending": "बाकी है",
        "status_taken": "ले ली गई",
        "status_missed": "छूट गई",
        "status_snoozed": "स्थगित",
        
        # Safety
        "safety_title": "दवा सुरक्षा समीक्षा",
        "safety_all_clear": "सभी सुरक्षा जांच पूरी हुईं। कोई गंभीर समस्या नहीं मिली।",
        "safety_issues_found": "संभावित मुद्दे की समीक्षा आवश्यक है",
        "safety_disclaimer": "मेडिगार्ड एआई केवल दवा प्रबंधन, नियम पालन, जानकारी और संभावित जोखिम जांच प्रदान करता है। यह बीमारी का निदान, दवा निर्धारण या खुराक बदलने का काम नहीं करता। किसी भी शंका पर अपने डॉक्टर या फार्मासिस्ट से बात करें।",
        "safety_action_consult": "कृपया इस संभावित मुद्दे पर अपने डॉक्टर या फार्मासिस्ट से चर्चा करें।",
        
        # Adherence
        "adherence_today": "आज का नियम पालन",
        "adherence_weekly": "साप्ताहिक नियम पालन",
        "adherence_monthly": "मासिक नियम पालन",
        "expected_doses": "अपेक्षित खुराक",
        "taken_doses": "ली गई",
        "missed_doses": "छूट गई",
        "pattern_evening_miss": "आपकी शाम की दवाएं अधिक बार छूट रही हैं।",
        "pattern_evening_suggest": "क्या आप शाम के लिए अतिरिक्त रिमाइंडर या राहुल को अलर्ट सेट करना चाहते हैं?",
        
        # Caregiver
        "caregiver_dashboard": "देखभालकर्ता पोर्टल",
        "caregiver_connected": "राहुल शर्मा (पुत्र)",
        "caregiver_consent_adherence": "नियम पालन स्थिति",
        "caregiver_consent_missed": "दवा छूटने का अलर्ट",
        "caregiver_consent_safety": "दवा सुरक्षा अलर्ट",
        "caregiver_consent_records": "पूर्ण मेडिकल रिकॉर्ड",
        "caregiver_alert_missed": "श्रीमती शर्मा जी की शाम की दवा की पुष्टि नहीं हुई है।",
        
        # Voice
        "voice_listening": "सुन रहे हैं... बोलिए",
        "voice_next_is": "आपकी अगली निर्धारित दवा {name} {strength} है। इसे {instruction} लेना है।",
        "voice_dose_recorded": "ठीक है। आपकी दवा ले ली गई दर्ज कर ली गई है।",
        "voice_unsafe_dose": "मैं दवा की खुराक में बदलाव की सलाह नहीं दे सकता। कृपया अपने डॉक्टर या फार्मासिस्ट के निर्देश का ही पालन करें।",
        "voice_adherence_status": "इस सप्ताह आपका दवा नियम पालन {percentage} प्रतिशत है।",
        "voice_help": "आप पूछ सकते हैं: 'मुझे अभी कौन सी दवा लेनी है?', या कह सकते हैं: 'मैंने दवा ले ली'। "
    },

    "mr": {
        "app_title": "मेडिगार्ड एआय",
        "tagline": "समजा. लक्षात ठेवा. सुरक्षित राहा. जोडलेले राहा.",
        "subtitle": "वैयक्तिकृत औषध सुरक्षा, पालन आणि काळजीवाहक सहाय्य",
        "greeting": "नमस्कार, शर्मा ताई",
        "senior_greeting": "नमस्कार, शर्मा ताई",
        "your_medicine_now": "तुमचे आत्ताचे औषध",
        "next_medicine": "पुढील नियोजित औषध",
        "no_pending_medicine": "सध्याची सर्व औषधे वेळेवर घेतली गेली आहेत. छान!",
        "take_now": "मी औषध घेतले",
        "hear_instructions": "सूचना ऐका",
        "talk_to_assistant": "मेडिगार्डशी बोला",
        "take_action_recorded": "औषध घेतल्याची नोंद यशस्वीरीत्या झाली आहे.",
        
        # Meal instructions
        "instruction_after_meal": "जेवणानंतर",
        "instruction_before_meal": "जेवणापूर्वी",
        "instruction_with_meal": "जेवणासोबत",
        "instruction_with_water": "भरपूर पाण्यासोबत",
        "instruction_empty_stomach": "उपाशीपोटी",
        
        # Times of day
        "morning": "सकाळ",
        "afternoon": "दुपार",
        "night": "रात्र",
        
        # Status
        "status_pending": "बाकी",
        "status_taken": "घेतले",
        "status_missed": "राहिले",
        "status_snoozed": "पुढे ढकलले",
        
        # Safety
        "safety_title": "औषध सुरक्षा तपासणी",
        "safety_all_clear": "सर्व सुरक्षा तपासण्या पूर्ण. कोणताही गंभीर धोका आढळला नाही.",
        "safety_issues_found": "संभाव्य मुद्याची तपासणी आवश्यक आहे",
        "safety_disclaimer": "मेडिगार्ड एआय हे औषध व्यवस्थापन, पालन साहाय्य, माहिती व संभाव्य धोका तपासणीसाठी आहे. हे कोणताही आजार निदान करत नाही, औषध बदलत नाही किंवा प्रिस्क्रिप्शन देत नाही. काही शंका असल्यास आपल्या डॉक्टरांशी किंवा फार्मासिस्टशी चर्चा करा.",
        "safety_action_consult": "कृपया या संभाव्य विषयावर आपल्या डॉक्टरांशी किंवा फार्मासिस्टशी चर्चा करा.",
        
        # Adherence
        "adherence_today": "आजचे औषध पालन",
        "adherence_weekly": "साप्ताहिक औषध पालन",
        "adherence_monthly": "मासिक औषध पालन",
        "expected_doses": "अपेक्षित मात्रा",
        "taken_doses": "घेतलेले",
        "missed_doses": "सुटलेले",
        "pattern_evening_miss": "तुमची संध्याकाळची औषधे जास्त वेळा सुटत आहेत.",
        "pattern_evening_suggest": "तुम्हाला संध्याकाळच्या औषधांसाठी अधिक ठळक आठवण किंवा राहुलला सूचना हवी आहे का?",
        
        # Caregiver
        "caregiver_dashboard": "काळजीवाहक पोर्टल",
        "caregiver_connected": "राहुल शर्मा (मुलगा)",
        "caregiver_consent_adherence": "औषध पालन स्थिती",
        "caregiver_consent_missed": "औषध सुटल्याचा इशारा",
        "caregiver_consent_safety": "औषध सुरक्षा इशारा",
        "caregiver_consent_records": "संपूर्ण वैद्यकीय नोंदी",
        "caregiver_alert_missed": "शर्मा ताईंनी संध्याकाळचे औषध घेतल्याची अद्याप खात्री झालेली नाही.",
        
        # Voice
        "voice_listening": "ऐकत आहे... बोला",
        "voice_next_is": "तुमचे पुढील नियोजित औषध {name} {strength} आहे. हे {instruction} घ्यायचे आहे.",
        "voice_dose_recorded": "ठीक आहे. तुम्ही औषध घेतल्याची नोंद झाली आहे.",
        "voice_unsafe_dose": "मी औषधाचा डोस ठरवू किंवा बदलू शकत नाही. कृपया डॉक्टरांच्या सल्ल्यानुसारच औषध घ्या आणि डॉक्टरांशी संपर्क साधा.",
        "voice_adherence_status": "या आठवड्यात तुमचे औषध पालन {percentage} टक्के आहे.",
        "voice_help": "तुम्ही विचारू शकता: 'माझी पुढची औषध कोणती?', किंवा सांगू शकता: 'मी औषध घेतले'."
    },
    "ta": {
        "instruction_after_meal": "உணவுக்குப் பிறகு",
        "instruction_before_meal": "உணவுக்கு முன்",
        "instruction_with_meal": "உணவுடன்",
        "instruction_with_water": "ஒரு முழு குவளை தண்ணீருடன்",
        "instruction_empty_stomach": "வெறும் வயிற்றில்",
        "morning": "காலை",
        "afternoon": "மதியம்",
        "night": "இரவு",
        "adherence_today": "இன்றைய மருந்து ஒழுங்கு",
        "adherence_weekly": "வாராந்திர மருந்து ஒழுங்கு",
        "adherence_monthly": "மாதாந்திர மருந்து ஒழுங்கு",
        "expected_doses": "எதிர்பார்க்கப்பட்ட மருந்துகள்",
        "taken_doses": "எடுக்கப்பட்டவை",
        "missed_doses": "தவறியவை",
        "voice_listening": "கேட்கிறது... பேசுங்கள்",
        "voice_next_is": "உங்கள் அடுத்த மருந்து {name} {strength}. இதை {instruction} எடுத்துக்கொள்ளவும்.",
        "voice_dose_recorded": "சரி. மருந்தை எடுத்ததாகப் பதிவு செய்துள்ளேன்.",
        "voice_unsafe_dose": "மருந்தின் அளவை நான் மாற்றவோ பரிந்துரைக்கவோ முடியாது. மருத்துவரின் அறிவுரையைப் பின்பற்றவும்.",
        "voice_adherence_status": "இந்த வாரம் உங்கள் மருந்து ஒழுங்கு {percentage} சதவீதம்.",
        "voice_help": "“எனது அடுத்த மருந்து எது?” என்று கேட்கலாம் அல்லது “மருந்தை எடுத்துவிட்டேன்” என்று சொல்லலாம்."
    }
}

def get_text(key: str, lang: str = "mr", **kwargs) -> str:
    lang_dict = TRANSLATIONS.get(lang, TRANSLATIONS["en"])
    text = lang_dict.get(key, TRANSLATIONS["en"].get(key, key))
    if kwargs:
        try:
            return text.format(**kwargs)
        except Exception:
            return text
    return text
