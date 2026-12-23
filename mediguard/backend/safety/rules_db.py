"""
MediGuard AI - Deterministic Clinical Knowledge Base
Contains curated interactions, duplicate therapy classes, allergy cross-reactivities,
and administration timing rules for the safety engine.
"""

DRUG_INTERACTIONS = [
    {
        "drugs": ["amlodipine", "simvastatin"],
        "severity": "medium",
        "title": "Amlodipine + Simvastatin Interaction",
        "description": "Amlodipine increases blood concentrations of Simvastatin, which may raise the risk of muscle pain or myopathy.",
        "recommendation": "Discuss with your doctor or pharmacist. The maximum recommended dose of Simvastatin with Amlodipine is typically 20 mg daily."
    },
    {
        "drugs": ["amlodipine", "ibuprofen"],
        "severity": "medium",
        "title": "Amlodipine + NSAID (Ibuprofen)",
        "description": "Regular use of NSAIDs like Ibuprofen can reduce the blood pressure lowering effect of Amlodipine and strain kidneys.",
        "recommendation": "Consult your doctor for suitable alternatives such as paracetamol for mild pain relief."
    },
    {
        "drugs": ["metformin", "contrast"],
        "severity": "high",
        "title": "Metformin + Iodinated Contrast",
        "description": "Radiological contrast dyes when combined with Metformin can potentially trigger lactic acidosis if renal function is reduced.",
        "recommendation": "Inform your physician before any CT scan or imaging procedure requiring IV contrast dye."
    },
    {
        "drugs": ["metformin", "glimepiride"],
        "severity": "low",
        "title": "Metformin + Glimepiride (Combination Therapy)",
        "description": "Combined use of multiple diabetes medications increases the risk of low blood sugar (hypoglycemia).",
        "recommendation": "Monitor your blood glucose levels regularly and carry a fast-acting glucose source if you feel dizzy or sweaty."
    },
    {
        "drugs": ["atorvastatin", "clarithromycin"],
        "severity": "high",
        "title": "Atorvastatin + Clarithromycin",
        "description": "Clarithromycin inhibits CYP3A4 enzymes, markedly increasing Atorvastatin blood levels and risk of muscle injury.",
        "recommendation": "Speak with your prescribing doctor immediately. A temporary pause or alternative antibiotic is typically advised."
    },
    {
        "drugs": ["amlodipine", "atenolol"],
        "severity": "low",
        "title": "Amlodipine + Atenolol (Synergistic Hypotension)",
        "description": "Co-administration of two blood pressure medications can occasionally cause dizziness or low blood pressure when standing up.",
        "recommendation": "Stand up slowly from sitting or lying positions. Report any lightheadedness to your physician."
    }
]

DRUG_CLASSES = {
    "Biguanides": ["metformin", "glucophage"],
    "Calcium Channel Blockers": ["amlodipine", "norvasc", "nifedipine", "felodipine", "diltiazem", "verapamil"],
    "Statins (Lipid Lowering)": ["atorvastatin", "lipitor", "rosuvastatin", "crestor", "simvastatin", "zocor", "pravastatin"],
    "ACE Inhibitors": ["ramipril", "enalapril", "lisinopril", "captopril", "perindopril"],
    "Angiotensin Receptor Blockers (ARBs)": ["telmisartan", "losartan", "olmesartan", "valsartan"],
    "Sulfonylureas": ["glimepiride", "gliclazide", "glipizide", "glyburide"],
    "NSAIDs (Pain Relievers)": ["ibuprofen", "diclofenac", "naproxen", "celecoxib", "mefenamic acid"],
    "Beta Blockers": ["atenolol", "metoprolol", "bisoprolol", "carvedilol"],
    "Diuretics": ["furosemide", "hydrochlorothiazide", "chlorthalidone", "spironolactone"]
}

ALLERGY_GROUPS = {
    "penicillin": ["amoxicillin", "ampicillin", "augmentin", "penicillin", "piperacillin"],
    "sulfa": ["sulfamethoxazole", "bactrim", "septra", "cotrimoxazole", "gliclazide", "celecoxib"],
    "aspirin": ["aspirin", "ecosprin", "disprin", "salicylate"],
    "nsaid": ["ibuprofen", "diclofenac", "naproxen", "ketorolac", "brufen", "voveran"],
    "statin": ["atorvastatin", "rosuvastatin", "simvastatin", "pravastatin"]
}

TIMING_RULES = {
    "metformin": {
        "preferred": "after_meal",
        "rationale": "Taking Metformin immediately after a meal significantly minimizes gastrointestinal discomfort and stomach upset."
    },
    "atorvastatin": {
        "preferred": "night",
        "rationale": "Cholesterol synthesis in the liver peaks at night, making bedtime administration the standard optimal recommendation."
    },
    "amlodipine": {
        "preferred": "morning",
        "rationale": "Blood pressure naturally rises in the morning. Taking Amlodipine each morning maintains smooth 24-hour control."
    }
}
