// Die sechs Rechtstexte, übernommen von der bisherigen Website und an diese hier angepasst. Eine Quelle für zwei Orte:
// das Fenster in der Seite (main.js, legalDialog) und die eigenen Seiten /impressum/, /datenschutz/ und so weiter (tools/legal.mjs), die auch ohne JavaScript und ohne 3D aufgehen.
// Jeder Text steht als Paar da: Deutsch, Englisch. Verbindlich ist Deutsch.
// 'gap' ist eine Angabe, die der Betreiber noch bestätigen muss. Sie ist auf der Seite gelb markiert. Ist sie bekannt, wird aus 'gap' ein 'p'.
// Wer am Browserspeicher, an Kamera oder Sensoren, am Hosting oder am Versand etwas ändert, ändert auch den Text dazu (tests/legal.test.mjs erinnert daran).

export const FIRM = {
  name: 'TRB Vermögensverwaltung UG (haftungsbeschränkt)', street: 'Trimburgstraße 10', town: '36039 Fulda', land: ['Deutschland', 'Germany'],
  by: ['Vertreten durch den Geschäftsführer Boldizsár Tóth', 'Represented by the managing director Boldizsár Tóth'], mail: 'info@tbr-online.com', phone: '+49 661 95 250 300',
  court: ['Amtsgericht Fulda, HRB 8415', 'Fulda Local Court (Amtsgericht), HRB 8415'], vat: ['Umsatzsteuer-Identifikationsnummer: DE358396879', 'VAT registration number: DE358396879'],
};
export const WORDS = {
  gap: ['Fehlt noch:', 'Still missing:'], all: ['Rechtliche Seiten', 'Legal pages'], own: ['Als eigene Seite öffnen', 'Open as a separate page'], back: ['Zurück zum Konfigurator', 'Back to the configurator'],
  english: ['Englische Fassung', 'English version'], binding: ['Verbindlich ist die deutsche Fassung.', 'The German version is the authoritative one.'], mail: ['E-Mail:', 'Email:'], phone: ['Telefon:', 'Telephone:'],
};
/** Die amtliche Mitteilung der EU, unverändert. Sie liegt neben der Seite /versand/ und fehlt in der einzelnen Datei. */
export const NOTICE = 'eu-gewaehrleistung-de.svg', RIGHTS = 'https://europa.eu/youreurope/garantien';

export const LEGAL = [
  { id: 'impressum', name: ['Impressum', 'Legal notice'], body: [
    ['h', 'Anbieter dieser Website', 'Provider of this website'], ['firm', 'name', 'by', 'mail', 'phone', 'court', 'vat'],
    ['h', 'Verbraucherstreitbeilegung', 'Consumer dispute resolution'],
    ['gap', 'Ob wir an einer Verbraucherschlichtung teilnehmen oder dazu verpflichtet sind, ergänzen wir hier noch.', 'We will add here whether we take part in consumer arbitration or are obliged to do so.'],
  ] },
  { id: 'datenschutz', name: ['Datenschutz', 'Privacy'], body: [
    ['h', 'Verantwortlicher und Kontakt', 'Data controller and contact details'], ['firm', 'name', 'by', 'mail', 'phone'],
    ['gap', 'Wir bestätigen noch, ob diese E-Mail-Adresse auch für Fragen zum Datenschutz gilt.', 'We are still checking whether this email address is also the correct one for enquiries regarding data protection.'],
    ['h', 'Beim Besuch dieser Website', 'When visiting this website'],
    ['p', 'Diese Website wird über Cloudflare ausgeliefert, einen Dienst der Cloudflare, Inc. in den USA. Damit sie bei dir ankommt, verarbeitet Cloudflare in unserem Auftrag technisch notwendige Verbindungsdaten, etwa die angeforderte Adresse und deine IP-Adresse. Das geschieht in Rechenzentren in den USA und in Europa und nur für begrenzte Zeit.', 'This website is delivered via Cloudflare, a service provided by Cloudflare, Inc. in the USA. To ensure you can access the site, Cloudflare processes technically necessary connection data on our behalf, such as the requested address and your IP address. This takes place in data centres in the USA and Europe and only for a limited period of time.'],
    ['p', 'Scheitert eine Verbindung, kann dein Browser das an Cloudflare melden. Auch dabei werden die angeforderte Adresse und deine IP-Adresse übermittelt.', 'If a connection fails, your browser may report this to Cloudflare. In this case, too, the requested address and your IP address will be transmitted.'],
    ['p', 'Grundlage ist unser berechtigtes Interesse, die Website sicher und zuverlässig auszuliefern (Art. 6 Abs. 1 Buchst. f DSGVO). Cloudflare ist nach dem EU-U.S. Data Privacy Framework zertifiziert, dem Datenschutzrahmen zwischen der EU und den USA. Fällt diese Grundlage weg, gelten die Standardvertragsklauseln der EU. [Mehr dazu bei Cloudflare](https://www.cloudflare.com/trust-hub/gdpr/)', 'The basis for this is our legitimate interest in ensuring that the website is delivered securely and reliably (Article 6(1)(f) of the GDPR). Cloudflare is certified under the EU-U.S. Data Privacy Framework, the data protection framework between the EU and the US. Should this framework cease to apply, the EU’s Standard Contractual Clauses will apply. [Find out more at Cloudflare](https://www.cloudflare.com/trust-hub/gdpr/)'],
    ['gap', 'Die genaue Aufbewahrungsfrist ergänzen wir noch.', 'We will add the exact retention period at a later date.'],
    ['h', 'Keine Cookies, keine fremde Werbung', 'No cookies, no third-party adverts'],
    ['p', 'Diese Website setzt keine Cookies, wertet dein Verhalten nicht aus und zeigt keine fremde Werbung. Schriften, Bilder, Filme und 3D-Modelle kommen alle von dieser Website selbst.', 'This website does not use cookies, does not analyse your behaviour and does not display third-party adverts. Fonts, images, videos and 3D models all come from this website itself.'],
    ['h', 'Deine Entwürfe auf deinem Gerät', 'Your designs on your device'],
    ['p', 'Damit dein Möbel beim nächsten Besuch noch da ist, speichert dein Browser einige Dinge auf deinem Gerät. Wir bekommen davon nichts, und eine Bestellung entsteht daraus nicht.', 'To ensure your furniture is still there the next time you visit, your browser stores certain information on your device. We do not receive any of this information, and it does not result in an order.'],
    ['ul', ['**Dein letztes Möbel**, damit du dort weiterbaust, wo du aufgehört hast', '**Your last piece of furniture**, so you can carry on building where you left off'], ['**Gesicherte Entwürfe und Warenkorb**, bis du sie entfernst', '**Saved designs and shopping basket**, until you remove them'], ['**Einstellungen**: Sprache, Tag oder Nacht, Zimmer, Zeitlupe und welche Tipps du schon gesehen hast', '**Settings**: language, day or night, room, slow motion and which tips you have already seen'], ['**Spiele**: Rekorde, Tempo, Farben, Sprache und die gewählte Kamera', '**Games**: records, speed, colours, language and the selected camera'], ['**Logofilm**: ob du ihn schon gesehen hast. Das vergisst dein Browser, sobald du den Tab schließt.', '**Logo film**: whether you have seen it yet. Your browser forgets this as soon as you close the tab.']],
    ['p', 'Alles andere bleibt, bis du es änderst oder löschst. Löschen kannst du es in den Website-Einstellungen deines Browsers. Dabei gehen auch gesicherte Entwürfe und der Warenkorb verloren.', 'Everything else will remain as it is until you change or delete it. You can delete it in your browser’s website settings. Doing so will also result in the loss of any saved designs and your shopping basket.'],
    ['gap', 'Die rechtliche Einordnung dieser Speicherung bestätigen wir noch.', 'We are still in the process of confirming the legal status of this data storage.'],
    ['h', 'Raumfoto, Kamera und Bewegungssensor', 'Room photo, camera and motion sensor'],
    ['p', 'Ein Foto von deinem Zimmer verarbeitet dein Browser auf deinem Gerät. Diese Website lädt es nicht hoch.', 'A photo of your room is processed by your browser on your device. This website does not upload it.'],
    ['p', 'Die Kamera startet nur, wenn du sie im Browser freigibst: um dein Möbel im eigenen Zimmer zu sehen oder um ein Spiel mit dem Körper zu steuern. Auch das Kamerabild lädt diese Website nicht hoch, und Ton nimmt sie nicht auf.', 'The camera will only start if you authorise it in your browser: to view your furniture in your own room or to control a game using your body. This website does not upload the camera feed, nor does it record any sound.'],
    ['p', 'Neigst du dein Smartphone, bewegt sich die Ansicht leicht mit. Auch diese Sensordaten bleiben auf deinem Gerät.', 'When you tilt your smartphone, the view moves slightly with it. This sensor data also remains on your device.'],
    ['h', 'Sprache, Tag und Nacht', 'Language, day and night'],
    ['p', 'Die erste Sprache richtet sich nach deinem Browser. Ob die Seite hell oder dunkel startet, richtet sich nach der Uhr deines Geräts. Beides liest die Website nur auf deinem Gerät aus. Du kannst es jederzeit umstellen.', 'The default language is determined by your browser. Whether the page loads in light or dark mode depends on your device’s clock. The website retrieves both pieces of information solely from your device. You can change this at any time.'],
    ['h', 'Ein Möbel teilen', 'Share a piece of furniture'],
    ['p', 'Ein geteilter Link enthält nur den Bauplan deines Möbels. Er steht hinter dem Zeichen # und wird beim Öffnen nicht an den Server übertragen.', 'A shared link contains only the plans for your piece of furniture. It appears after the # symbol and is not transmitted to the server when the link is opened.'],
    ['h', 'Anfragen und Bestellungen', 'Enquiries and orders'],
    ['p', 'Preise rechnet dein Gerät selbst aus. Über diese Website kannst du noch nichts anfragen, bestellen oder bezahlen. Sie nimmt deshalb keine Namen, Adressen oder Zahlungsdaten entgegen.', 'Your device calculates the prices itself. You cannot yet use this website to make enquiries, place orders or make payments. It therefore does not collect any names, addresses or payment details.'],
    ['p', 'Schreibst du uns eine E-Mail oder rufst du an, verarbeiten wir deine Angaben, um dir zu antworten.', 'If you send us an email or give us a call, we will process your details so that we can reply to you.'],
    ['gap', 'Rechtsgrundlage, Empfänger und Löschfristen für Anfragen und Bestellungen ergänzen wir, bevor der Verkauf startet.', 'We will add the legal basis, recipients and retention periods for enquiries and orders before sales begin.'],
    ['h', 'Deine Datenschutzrechte', 'Your data protection rights'],
    ['p', 'Nach den jeweils anwendbaren Voraussetzungen hast du Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch. Eine erteilte Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen.', 'Subject to the applicable conditions, you have the right to access, rectification, erasure, restriction of processing, data portability and objection. You may withdraw any consent you have given at any time with effect for the future.'],
    ['p', 'Außerdem kannst du dich bei einer Datenschutzaufsichtsbehörde beschweren. Für unseren Sitz in Fulda ist zuständig:', 'You can also lodge a complaint with a data protection supervisory authority. The competent authority for our head office in Fulda is:'],
    ['post', 'Der Hessische Beauftragte für Datenschutz und Informationsfreiheit', 'Postfach 31 63', '65021 Wiesbaden', '[datenschutz.hessen.de](https://www.datenschutz.hessen.de)'],
    ['p', 'Stand: Dezember 2026', 'As at December 2026'],
  ] },
  { id: 'widerruf', name: ['Widerruf', 'Withdrawal'], body: [
    ['h', 'Vertrag widerrufen', 'Withdraw from a contract'],
    ['p', 'Du brauchst kein Kundenkonto und musst keinen Grund nennen. Du kannst den gesamten Vertrag oder einzelne Artikel widerrufen. Schick uns deine Widerrufserklärung per E-Mail oder Post an:', 'You do not need a customer account and do not need to give a reason. You may withdraw from the entire contract or from individual items. Please send us your notice of withdrawal by email or post to:'], ['firm', 'name', 'mail'],
    ['h', 'Informationen zum Widerrufsrecht', 'Information on the right of withdrawal'],
    ['p', 'Über diese Website kannst du noch nichts bestellen.', 'You cannot order anything via this website yet.'],
    ['gap', 'Bevor der Verkauf startet, ergänzen wir die Widerrufsbelehrung, die Rücksendeadresse, die Rücksendekosten und ein Widerrufsformular zum Ausfüllen auf dieser Website. Das gilt auch für die Kosten bei Möbeln, die nicht als Paket verschickt werden können.', 'Before sales begin, we will add the instructions on withdrawal, the returns address, the returns costs and a withdrawal form to be completed on this website. This also applies to the costs for furniture that cannot be sent as a parcel.'],
    ['h', 'Muster-Widerrufsformular', 'Model withdrawal form'],
    ['p', 'Wenn du den Vertrag widerrufen möchtest, kannst du auch dieses Formular ausfüllen und per E-Mail oder Post an uns senden. Die Verwendung des Formulars ist nicht vorgeschrieben.', 'If you wish to withdraw from the contract, you may also complete this form and send it to us by email or post. You are not required to use this form.'],
    ['form', ['An:', 'To:'], ['Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*) / die Erbringung der folgenden Dienstleistung (*):', 'I/We (*) hereby give notice that I/We (*) withdraw from my/our (*) contract of sale of the following goods (*) / for the provision of the following service (*):'], ['Bestellt am (*) / erhalten am (*):', 'Ordered on (*) / received on (*):'], ['Name des/der Verbraucher(s):', 'Name of consumer(s):'], ['Anschrift des/der Verbraucher(s):', 'Address of consumer(s):'], ['Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier):', 'Signature of consumer(s) (only if this form is notified on paper):'], ['Datum:', 'Date:'], ['(*) Unzutreffendes streichen.', '(*) Delete as appropriate.']],
  ] },
  { id: 'versand', name: ['Versand und Zahlung', 'Delivery and payment'], body: [
    ['h', 'Lieferung und Kosten', 'Delivery and costs'],
    ['p', 'Wir liefern ausschließlich innerhalb Deutschlands. Alle Preise verstehen sich inklusive 19 % MwSt., zuzüglich Versandkosten.', 'We deliver exclusively within Germany. All prices include 19 % VAT, plus delivery charges.'],
    ['p', 'Der Warenkorb rechnet mit 49 € Versand, ab 500 € Warenwert ist der Versand gratis. Vorrätige Teile kommen in bis zu 5 Tagen, nicht vorrätige Teile liefern wir innerhalb von 12 Wochen nach. Den Bestand prüfen wir vor der Zahlung.', 'The shopping basket shows a delivery charge of €49; delivery is free on orders of €500 or more. Items in stock will arrive within 5 days; items not in stock will be delivered within 12 weeks. We check stock levels before payment is taken.'],
    ['gap', 'Versandkosten, Lieferzeiten, Lieferart und Montage sind noch nicht endgültig bestätigt.', 'Delivery charges, delivery times, delivery method and assembly have not yet been finalised.'],
    ['h', 'Planen und anfragen', 'Plan and enquire'],
    ['p', 'Du kannst Möbel und Systemteile zusammenstellen. Ein Entwurf oder eine unverbindliche Anfrage löst keine Zahlung und keine Bestellung aus. Verbindliche Gesamtpreise und Lieferbedingungen stehen fest, bevor ein Vertrag geschlossen wird.', 'You can put together furniture and system components. A design or a non-binding enquiry does not trigger any payment or order. Binding total prices and delivery terms are finalised before a contract is concluded.'],
    ['h', 'Zahlung', 'Payment'],
    ['p', 'Bezahlen kannst du auf dieser Website noch nicht.', 'You cannot make payments on this website yet.'],
    ['gap', 'Welche Zahlungsarten es gibt, ergänzen wir, bevor der Verkauf startet.', 'We will add details of the available payment methods before sales begin.'],
    ['h', 'Vertragsschluss und Korrekturen', 'Conclusion of the contract and amendments'],
    ['p', 'Im Warenkorb kannst du Artikel entfernen, Mengen ändern und deine Planung prüfen. Eine Bestellung entsteht daraus noch nicht.', 'In your shopping basket, you can remove items, change quantities and check your design. This does not yet constitute an order.'],
    ['gap', 'Wie ein Vertrag zustande kommt, in welcher Sprache wir ihn schließen und wie wir ihn speichern, ergänzen wir, bevor der Verkauf startet.', 'We will provide further details on how a contract is formed, the language in which we enter into it and how we store it before sales begin.'],
    ['h', 'Deine gesetzlichen Gewährleistungsrechte', 'Your statutory warranty rights'], ['notice', 'Amtliche Mitteilung der EU zur gesetzlichen Gewährleistung. Sie steht darunter auch als Text.', 'Official EU notice regarding the statutory guarantee, in German. The text is also provided below.'],
    ['p', `[Weitere Informationen zu deinen Rechten](${RIGHTS})`, `[Further information about your rights](${RIGHTS})`],
    ['more', ['Mitteilung als Text lesen', 'Read the notice as text'], [
      ['p', '**Gesetzliche Gewährleistung**', '**Statutory warranty**'],
      ['p', 'Mindestens zwei Jahre gesetzliche Gewährleistung der Vertragsmäßigkeit für Waren, die in der Europäischen Union verkauft werden.', 'A statutory guarantee of conformity with the contract for at least two years for goods sold within the European Union.'],
      ['p', 'Verbraucherinnen und Verbraucher können ihre Rechte im Rahmen des gesetzlichen Gewährleistungsrechts geltend machen, z. B. wenn die Waren', 'Consumers can assert their rights under statutory warranty law, for example if the goods'],
      ['ul', ['nicht der Beschreibung entsprechen,', 'do not match the description,'], ['nicht bestimmungsgemäß funktionieren.', 'do not function as intended.']],
      ['p', 'Verkäufer haften für jede Vertragswidrigkeit, die zum Zeitpunkt der Lieferung der Waren bestand und innerhalb des Zeitraums der gesetzlichen Gewährleistung erkennbar wird. Verkäufer müssen in solchen Fällen Folgendes anbieten:', 'Sellers are liable for any lack of conformity that existed at the time of delivery of the goods and becomes apparent within the statutory warranty period. In such cases, sellers must offer the following:'],
      ['ul', ['kostenlose Nachbesserung oder kostenlose Ersatzlieferung,', 'free repair or free replacement,'], ['in bestimmten Fällen eine Preisminderung oder eine vollständige Erstattung des Kaufpreises.', 'in certain cases, a price reduction or a full refund of the purchase price.']],
      ['p', 'In einigen Ländern gilt ein längerer Zeitraum für die gesetzliche Gewährleistung. Für gebrauchte Waren kann ein kürzerer Zeitraum gelten, jedoch nicht weniger als ein Jahr.', 'In some countries, the statutory warranty period is longer. A shorter period may apply to second-hand goods, but this must not be less than one year.'],
      ['p', `Für weitere Informationen zu Ihren Rechten in einem bestimmten Land scannen Sie den nachstehenden QR-Code oder fragen Sie den Verkäufer. [europa.eu/youreurope/garantien](${RIGHTS})`, `For further information about your rights in a specific country, scan the QR code below or ask the seller. [europa.eu/youreurope/garantien](${RIGHTS})`],
      ['p', '**Was ist zu tun, wenn Sie vertragswidrige Waren erhalten?**', '**What should you do if you receive goods that do not comply with the terms of the contract?**'],
      ['ol', ['Melden Sie dem Verkäufer das Problem so bald wie möglich.', 'Please report the problem to the seller as soon as possible.'], ['Legen Sie einen Kaufnachweis vor, z. B. die Quittung, Rechnung oder einen Kontoauszug.', 'Please provide proof of purchase, e.g. a receipt, invoice or bank statement.']],
      ['p', 'Verkäufer und Hersteller können auch gewerbliche Garantien gewähren, die unabhängig von der gesetzlichen Gewährleistung gelten. Diese GARAN-Kennzeichnung zeigt beispielsweise, dass der Hersteller eine gewerbliche Haltbarkeitsgarantie ohne zusätzliche Kosten gewährt, die die gesamte Ware abdeckt.', 'Sellers and manufacturers may also offer commercial guarantees that apply independently of the statutory warranty. The GARAN label, for example, indicates that the manufacturer offers a commercial durability guarantee covering the entire product at no extra cost.'],
    ]],
  ] },
  { id: 'produktsicherheit', name: ['Produktsicherheit', 'Product safety'], body: [
    ['h', 'Bestimmungsgemäßer Einsatz', 'Intended use'],
    ['p', 'Simpli Connect ist für trockene Innenräume vorgesehen. Verchromtes Stahlrohr ist nicht für dauerhaft feuchte Räume oder den Außenbereich geeignet; dort kann Rost entstehen. In Küchen muss das Möbel außerhalb direkter Spritzwasserbereiche stehen.', 'Simpli Connect is designed for dry indoor use. Chrome-plated steel tubing is not suitable for permanently damp rooms or outdoor use, as this may lead to rust. In kitchens, the furniture must be positioned away from areas exposed to direct splashes of water.'],
    ['h', 'Aufbau und sichere Nutzung', 'Assembly and safe use'],
    ['p', 'Raumbilder zeigen Einrichtungsideen. Sie sind keine Montageanleitung und belegen keine Traglast oder Kippsicherheit.', 'Room images show interior design ideas. They are not assembly instructions, nor do they constitute proof of load-bearing capacity or stability.'],
    ['p', 'Vor Montage und Nutzung brauchst du die Herstelleranweisungen für genau deinen Aufbau. Das gilt besonders für hohe Möbel, Wandbefestigung, Glasflächen und die Nutzung im Kinderzimmer.', 'Before assembly and use, you will need the manufacturer’s instructions for your specific assembly. This applies in particular to tall pieces of furniture, wall mounting, glass surfaces and use in children’s bedrooms.'],
    ['gap', 'Eine bestätigte Sicherheitsanleitung mit Belastungsgrenzen und Schutz gegen Umkippen.', 'Approved safety instructions setting out load limits and measures to prevent the furniture from tipping over.'],
    ['h', 'Hersteller und Produktidentifikation', 'Manufacturer and product identification'],
    ['p', 'Jedes Systemteil hat eine Artikelnummer. Nenn sie bitte zusammen mit deinem Aufbau, wenn du eine Frage zur Sicherheit hast.', 'Every part of the system has an item number. Please quote this, along with your configuration, if you have any questions regarding safety.'],
    ['gap', 'Name, Postadresse und E-Mail-Adresse des Herstellers und, falls nötig, der verantwortlichen Person in der EU ergänzen wir noch.', 'We will add the name, postal address and email address of the manufacturer and, where necessary, the person responsible within the EU.'],
  ] },
  { id: 'barrierefreiheit', name: ['Barrierefreiheit', 'Accessibility'], body: [
    ['h', 'Zugang zur Website', 'Access to the website'],
    ['p', 'Produktinformationen stehen auch als Text zur Verfügung. Den Konfigurator kannst du mit der Tastatur bedienen, Texte und den Shop kannst du vergrößern. Wünschst du dir auf deinem Gerät weniger Bewegung, lässt die Website Vorspann, Kameraflüge und Übergänge weg. Beim Bauen bewegen sich nur noch die Teile und die Ansicht.', 'Product information is also available in text form. You can navigate the configurator using your keyboard, and you can zoom in on text and the shop. If you would prefer less movement on your device, the website omits the opening sequence, camera flights and transitions. While you are building, only the parts and the view move.'],
    ['h', 'Stand der Prüfung', 'Status of the audit'],
    ['p', 'Eine vollständige Prüfung aller Bereiche mit Tastatur und assistiven Technologien steht noch aus. Wir behaupten deshalb keine vollständige Barrierefreiheit.', 'A full audit of all areas using a keyboard and assistive technologies has yet to be carried out. We therefore do not claim that the site is fully accessible.'],
    ['h', 'Gesetzlicher Anwendungsbereich', 'Statutory scope of application'],
    ['gap', 'Ob und in welchem Umfang das deutsche Barrierefreiheitsstärkungsgesetz (BFSG) für uns gilt, prüfen wir noch.', 'We are still assessing whether, and to what extent, the German Act on Strengthening Accessibility (BFSG) applies to us.'],
    ['h', 'Barriere melden', 'Report a barrier'],
    ['p', 'Stößt du auf eine Barriere, schreib uns:', 'If you come across a barrier, please get in touch:'], ['firm', 'mail'],
    ['gap', 'Wir bestätigen noch, ob diese Adresse dafür die richtige ist.', 'We are still checking whether this is the correct address.'],
  ] },
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** **fett** und [Wort](Adresse) */
const rich = s => esc(s).replace(/(\d) (?=[%€]|Tage|Wochen|weeks|days)/g, '$1\u00a0').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[(.+?)\]\((https:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const mail = `<a href="mailto:${FIRM.mail}">${FIRM.mail}</a>`, phone = `<a href="tel:${FIRM.phone.replace(/ /g, '')}">${FIRM.phone}</a>`;

/** Ein Text als HTML. l: 0 Deutsch, 1 Englisch. level: Rang der Zwischenüberschriften. notice: Weg zum Ordner der amtlichen Mitteilung, null lässt sie weg. */
export function legal(id, l = 0, { level = 3, notice = './' } = {}) {
  const post = [FIRM.name, FIRM.street, FIRM.town, FIRM.land[l]], list = (tag, t) => `<${tag}>${t.map(q => `<li>${rich(q[l])}</li>`).join('')}</${tag}>`, kinds = {
    h: (...t) => `<h${level}>${rich(t[l])}</h${level}>`, p: (...t) => `<p>${rich(t[l])}</p>`, gap: (...t) => `<p class="gap"><b>${WORDS.gap[l]}</b> ${rich(t[l])}</p>`,
    firm: (...k) => `<address>${k.map(k => ({ name: post.map(esc).join('<br>'), mail: `${WORDS.mail[l]} ${mail}`, phone: `${WORDS.phone[l]} ${phone}` })[k] ?? esc(FIRM[k][l])).join('<br>')}</address>`,
    post: (...t) => `<address>${t.map(rich).join('<br>')}</address>`, ul: (...t) => list('ul', t), ol: (...t) => list('ol', t),
    form: (to, ...t) => `<div class="form"><p>${esc(to[l])} ${[...post, FIRM.mail].map(esc).join(', ')}</p>${t.map(q => `<p>${esc(q[l])}</p>`).join('')}</div>`,
    notice: (...t) => notice !== null ? `<figure><a href="${notice}${NOTICE}" target="_blank" rel="noopener"><img src="${notice}${NOTICE}" width="595" height="842" loading="lazy" alt="${esc(t[l])}"></a></figure>` : '',
    more: (name, body) => `<details><summary>${esc(name[l])}</summary>${all(body)}</details>`,
  }, all = body => body.map(([k, ...a]) => kinds[k](...a)).join('\n');
  return all(LEGAL.find(q => q.id === id).body);
}
