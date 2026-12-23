import { Language } from "@/types/language.types";

export type OnboardingTranslations = {
  // Step 1: language
  languageTitle: string;
  languageSubtitle: string;
  next: string;

  // Step 2: location
  locationSubtitle: string;
  allowLocation: string;
  skip: string;
  locationOff: string;

  // Step 3: permissions
  permissionsSubtitle: string;
  batteryBody: string;
  alarmBody: string;
  finish: string;

  // Alerts
  notificationsError: string;
};

export const ONBOARDING_TR: Record<Language, OnboardingTranslations> = {
  // ------------------------------------------------------------
  // English
  // ------------------------------------------------------------
  en: {
    languageTitle: "Choose Your Language",
    languageSubtitle: "Select your preferred language to continue",
    next: "Next",
    locationSubtitle: "Enable location to get accurate prayer times for your area.",
    allowLocation: "Allow Location",
    skip: "Skip",
    locationOff: "Location is turned off. It can be turned on later in Settings.",
    permissionsSubtitle: "Adjust these settings so prayer reminders arrive on time.",
    batteryBody: "Disable battery optimization so reminders arrive on time.",
    alarmBody: "Enable exact alarms for precise prayer reminders.",
    finish: "Finish",
    notificationsError: "Failed to request notifications. Please try again.",
  },

  // ------------------------------------------------------------
  // Deutsch
  // ------------------------------------------------------------
  de: {
    languageTitle: "Wähle deine Sprache",
    languageSubtitle: "Wähle deine bevorzugte Sprache, um fortzufahren",
    next: "Weiter",
    locationSubtitle: "Aktiviere den Standort für genaue Gebetszeiten in deiner Region.",
    allowLocation: "Standort erlauben",
    skip: "Überspringen",
    locationOff: "Der Standort ist deaktiviert. Er kann später in den Einstellungen aktiviert werden.",
    permissionsSubtitle: "Passe diese Einstellungen an, damit Gebetserinnerungen pünktlich ankommen.",
    batteryBody: "Deaktiviere die Akkuoptimierung, damit Erinnerungen pünktlich ankommen.",
    alarmBody: "Aktiviere exakte Alarme für pünktliche Gebetserinnerungen.",
    finish: "Fertig",
    notificationsError: "Benachrichtigungen konnten nicht angefragt werden. Bitte versuche es erneut.",
  },

  // ------------------------------------------------------------
  // Français
  // ------------------------------------------------------------
  fr: {
    languageTitle: "Choisissez votre langue",
    languageSubtitle: "Sélectionnez votre langue pour continuer",
    next: "Suivant",
    locationSubtitle: "Activez la localisation pour des horaires de prière précis dans votre région.",
    allowLocation: "Autoriser la localisation",
    skip: "Passer",
    locationOff: "La localisation est désactivée. Elle peut être activée plus tard dans les paramètres.",
    permissionsSubtitle: "Ajustez ces réglages pour recevoir vos rappels de prière à l'heure.",
    batteryBody: "Désactivez l'optimisation de la batterie pour que les rappels arrivent à l'heure.",
    alarmBody: "Activez les alarmes exactes pour des rappels de prière précis.",
    finish: "Terminer",
    notificationsError: "Impossible de demander les notifications. Veuillez réessayer.",
  },

  // ------------------------------------------------------------
  // Shqip
  // ------------------------------------------------------------
  sq: {
    languageTitle: "Zgjidh gjuhën",
    languageSubtitle: "Zgjidh gjuhën për të vazhduar",
    next: "Vazhdo",
    locationSubtitle: "Aktivizo lokacionin për kohë të sakta të namazit në vendin tënd.",
    allowLocation: "Lejo lokacionin",
    skip: "Kalo",
    locationOff: "Lokacioni është i çaktivizuar. Mund të aktivizohet më vonë te Cilësimet.",
    permissionsSubtitle: "Rregullo këto cilësime, që kujtesat e namazit të vijnë në kohë.",
    batteryBody: "Çaktivizo optimizimin e baterisë, që kujtesat të mos vonohen.",
    alarmBody: "Lejo alarmet e sakta për kujtesa pa vonesë.",
    finish: "Përfundo",
    notificationsError: "Njoftimet nuk u aktivizuan. Provo përsëri.",
  },

  // ------------------------------------------------------------
  // Bosanski
  // ------------------------------------------------------------
  bs: {
    languageTitle: "Odaberite jezik",
    languageSubtitle: "Odaberite željeni jezik za nastavak",
    next: "Dalje",
    locationSubtitle: "Omogućite lokaciju za tačna vremena namaza u vašem mjestu.",
    allowLocation: "Dozvoli lokaciju",
    skip: "Preskoči",
    locationOff: "Lokacija je isključena. Može se uključiti kasnije u postavkama.",
    permissionsSubtitle: "Podesite ove postavke da podsjetnici za namaz stižu na vrijeme.",
    batteryBody: "Isključite optimizaciju baterije da podsjetnici stignu na vrijeme.",
    alarmBody: "Uključite tačne alarme za precizne podsjetnike za namaz.",
    finish: "Završi",
    notificationsError: "Obavještenja se ne mogu zatražiti. Pokušajte ponovo.",
  },

  // ------------------------------------------------------------
  // Македонски
  // ------------------------------------------------------------
  mk: {
    languageTitle: "Изберете јазик",
    languageSubtitle: "Изберете го посакуваниот јазик за да продолжите",
    next: "Понатаму",
    locationSubtitle: "Овозможете ја локацијата за точни времиња на намаз во вашето место.",
    allowLocation: "Дозволи локација",
    skip: "Прескокни",
    locationOff: "Локацијата е исклучена. Може да се вклучи подоцна во поставките.",
    permissionsSubtitle: "Прилагодете ги овие поставки за потсетниците за намаз да стигнуваат навреме.",
    batteryBody: "Исклучете ја оптимизацијата на батеријата за потсетниците да стигнат навреме.",
    alarmBody: "Вклучете точни аларми за прецизни потсетници за намаз.",
    finish: "Заврши",
    notificationsError: "Известувањата не може да се побараат. Обидете се повторно.",
  },

  // ------------------------------------------------------------
  // Türkçe
  // ------------------------------------------------------------
  tr: {
    languageTitle: "Dilinizi Seçin",
    languageSubtitle: "Devam etmek için tercih ettiğiniz dili seçin",
    next: "İleri",
    locationSubtitle: "Bölgeniz için doğru namaz vakitleri almak üzere konumu etkinleştirin.",
    allowLocation: "Konuma İzin Ver",
    skip: "Atla",
    locationOff: "Konum kapalı. Daha sonra Ayarlar'dan açılabilir.",
    permissionsSubtitle: "Namaz hatırlatmalarının zamanında gelmesi için bu ayarları yapın.",
    batteryBody: "Hatırlatmaların zamanında gelmesi için pil optimizasyonunu kapatın.",
    alarmBody: "Hassas namaz hatırlatmaları için tam zamanlı alarmları etkinleştirin.",
    finish: "Bitir",
    notificationsError: "Bildirim izni istenemedi. Lütfen tekrar deneyin.",
  },

  // ------------------------------------------------------------
  // Arabic
  // ------------------------------------------------------------
  ar: {
    languageTitle: "اختر لغتك",
    languageSubtitle: "اختر لغتك المفضلة للمتابعة",
    next: "التالي",
    locationSubtitle: "فعّل الموقع للحصول على مواقيت صلاة دقيقة لمنطقتك.",
    allowLocation: "السماح بالموقع",
    skip: "تخطي",
    locationOff: "الموقع متوقف. يمكن تفعيله لاحقًا في الإعدادات.",
    permissionsSubtitle: "اضبط هذه الإعدادات لتصلك تذكيرات الصلاة في وقتها.",
    batteryBody: "أوقف تحسين البطارية حتى تصل التذكيرات في وقتها.",
    alarmBody: "فعّل المنبهات الدقيقة لتذكيرات صلاة دقيقة.",
    finish: "إنهاء",
    notificationsError: "تعذّر طلب الإشعارات. حاول مرة أخرى.",
  },
};
