(() => {
  'use strict';

  const index = document.getElementById('learnIndex');
  const article = document.getElementById('learnArticle');
  const title = document.getElementById('lessonTitle');
  const content = document.getElementById('lessonContent');
  const groups = [
    { id:'purification', title:'Purification', arTitle:'الطهارة',
      topics:['wudu', 'ghusl', 'tayammum', 'without-purification'] },
    { id:'prayer', title:'Prayer and its rulings', arTitle:'الصلاة وأحكامها',
      topics:['prayer', 'joining-prayer', 'sujood-al-sahw', 'travel', 'praying-while-ill', 'night-prayer', 'remembrance'] },
    { id:'fasting', title:'Fasting', arTitle:'الصيام', topics:['fasting-practices'] },
    { id:'remembrance', title:'Remembrance and Qur’an', arTitle:'الأذكار والقرآن',
      topics:['al-mulk'] }
  ];
  // These sections have one source on both platforms and at all three entry points.
  const fastingTopic = {
    id:'fasting-practices', title:'Fasting and iftar', arTitle:'الصيام والإفطار',
    description:'Suhoor, breaking the fast and du‘as', arDescription:'السحور والإفطار وأدعية الصائم',
    sections:[
      { title:'Breaking the fast', arTitle:'عند الإفطار',
        en:'Break your fast when the sun has set. It is Sunnah not to delay. Before praying Maghrib, the Prophet ﷺ would have fresh dates, or dried dates if none were available. If he had neither, he drank water.\n\nAfter breaking his fast, he would say:',
        ar:'إذا غربت الشمس فالسنة أن تعجّل الفطر. كان النبي ﷺ يفطر قبل صلاة المغرب على رطبات، فإن لم يجد فعلى تمرات، فإن لم يجد شرب ماءً.\n\nوكان إذا أفطر قال:',
        evidence:[{ar:'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
          transliteration:'Dhahabaz zama u, wabtallatil urooq, wa thabatal ajru in shaa Allaah.',
          en:'The thirst is gone, the veins are moist, and the reward is assured, if Allah wills.'}],
        refs:[['Du‘a: Abu Dawud 2357 · Hasan (al-Albani)','https://sunnah.com/abudawud:2357','الدعاء: أبو داود ٢٣٥٧ · حسن عند الألباني'],
          ['Sunset: Sahih al-Bukhari 1954','https://sunnah.com/bukhari:1954','غروب الشمس: صحيح البخاري ١٩٥٤'],
          ['Hastening iftar: Sahih al-Bukhari 1957','https://sunnah.com/bukhari:1957','تعجيل الإفطار: صحيح البخاري ١٩٥٧'],
          ['Dates or water: Abu Dawud 2356 · Hasan sahih (al-Albani)','https://sunnah.com/abudawud:2356','التمر والماء: أبو داود ٢٣٥٦ · حسن صحيح عند الألباني']] },
      { title:'Suhoor', arTitle:'السحور',
        en:'Have a meal before dawn if you can. The Prophet ﷺ encouraged suhoor because there is blessing in it. Eating and drinking end at true dawn, when Fajr begins.',
        ar:'تسحّر إن تيسّر لك؛ فقد حثّ النبي ﷺ على السحور لما فيه من بركة. وينتهي وقت الأكل والشرب بطلوع الفجر الصادق، وهو أول وقت صلاة الفجر.',
        refs:[['Sahih al-Bukhari 1923','https://sunnah.com/bukhari:1923','صحيح البخاري ١٩٢٣'],['Qur’an 2:187','https://quran.com/2/187','البقرة ١٨٧']] },
      { title:'If someone insults you while fasting', arTitle:'إذا شتمك أحد وأنت صائم',
        en:'Rather than trading insults or fighting, say “I am fasting.” In this narration the Prophet ﷺ said to say it twice.',
        ar:'لا تردّ السبّ بمثله ولا تقاتل، بل قل: «إني صائم». وفي هذه الرواية أن تقولها مرتين.',
        evidence:[{ar:'إِنِّي صَائِمٌ', transliteration:'Innee saa im.', en:'I am fasting.'}],
        refs:[['Sahih al-Bukhari 1894','https://sunnah.com/bukhari:1894','صحيح البخاري ١٨٩٤']] },
      { title:'When someone hosts you for a meal', arTitle:'الدعاء لصاحب الطعام',
        en:'After eating at Sa‘d ibn ‘Ubadah’s home, the Prophet ﷺ made this du‘a for his host. You can say it to someone who serves you iftar, too.',
        ar:'لما أكل النبي ﷺ عند سعد بن عبادة رضي الله عنه دعا له بهذا الدعاء. ولك أن تقوله لمن قدّم لك الإفطار أيضًا.',
        evidence:[{ar:'أَفْطَرَ عِنْدَكُمُ الصَّائِمُونَ، وَأَكَلَ طَعَامَكُمُ الْأَبْرَارُ، وَصَلَّتْ عَلَيْكُمُ الْمَلَائِكَةُ',
          transliteration:'Aftara indakumus saa imoon, wa akala ta aamakumul abraar, wa sallat alaykumul malaa ikah.',
          en:'May those who fast break their fast with you, may the righteous eat your food, and may the angels pray for you.'}],
        refs:[['Abu Dawud 3854 · Sahih (al-Albani)','https://sunnah.com/abudawud:3854','أبو داود ٣٨٥٤ · صحيح عند الألباني']] }
    ]
  };

  function fastingGuide(isArabic, expanded) {
    const fragment = document.createDocumentFragment();
    for (const [i, section] of fastingTopic.sections.entries()) {
      const row = element('details');
      row.className = 'fasting-practice';
      row.dataset.localised = '';
      row.open = expanded && i === 0;
      row.append(element('summary', isArabic ? section.arTitle : section.title));
      const body = renderSection(section, isArabic);
      // The native summary already provides this heading.
      body.querySelector('h3').remove();
      row.append(body);
      fragment.append(row);
    }
    return fragment;
  }

  let activeTopic;
  let topicListScroll = 0;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function language(node, lang) {
    node.lang = lang === 'ar' ? 'ar' : 'en-GB';
    node.dir = lang === 'ar' ? 'rtl' : 'ltr';
    return node;
  }

  function lessonText(text, lang) {
    const block = language(element('div'), lang);
    for (const paragraph of text.split('\n\n')) {
      if (/^1\. /.test(paragraph)) {
        const list = element('ol');
        for (const point of paragraph.split('\n')) list.append(element('li', point.replace(/^\d+\. /, '')));
        block.append(list);
      } else {
        block.append(element('p', paragraph));
      }
    }
    return block;
  }

  function renderEvidence(quote, isArabic) {
    const block = element('blockquote');
    block.className = 'lesson-evidence';
    block.append(language(element('p', quote.ar), 'ar'));
    if (!isArabic) {
      if (quote.transliteration) {
        const words = element('p', quote.transliteration);
        words.className = 'lesson-pronunciation';
        language(words, 'en');
        block.append(words);
      }
      block.append(language(element('p', quote.en), 'en'));
    }
    if (quote.name) {
      const name = isArabic ? quote.arName || SalahLocale.arabicReference(quote.name) : quote.name;
      block.append(element('cite', name));
    }
    return block;
  }

  function renderReferences(sources, isArabic) {
    const refs = element('div');
    refs.className = 'lesson-references';
    for (const [name, url, arName] of sources) {
      const link = element('a', isArabic ? arName || SalahLocale.arabicReference(name) : name);
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      refs.append(link);
    }
    return refs;
  }

  function referencePanel(sources, isArabic, label = isArabic ? 'المراجع' : 'References') {
    const panel = element('details');
    panel.className = 'lesson-sources';
    panel.append(element('summary', label), renderReferences(sources, isArabic));
    return panel;
  }

  function renderComparisons(comparisons, isArabic) {
    const panel = element('details');
    panel.className = 'lesson-views';
    panel.append(element('summary', isArabic ? 'أقوال العلماء' : 'Scholarly views'));
    for (const comparison of comparisons) {
      const group = element('div');
      group.className = 'lesson-view-group';
      group.append(element('h4', isArabic ? comparison.arTitle : comparison.title));
      for (const view of comparison.views) {
        const entry = element('div');
        entry.className = 'lesson-view';
        entry.append(element('strong', isArabic ? view.arTitle : view.title),
          element('p', isArabic ? view.ar : view.en), renderReferences(view.refs, isArabic));
        group.append(entry);
      }
      panel.append(group);
    }
    return panel;
  }

  function renderRecital(key, isArabic) {
    const quote = window.SalahLessonRecitals[key];
    const reading = element('section');
    reading.className = 'lesson-recital';
    reading.id = 'recite-' + key;
    reading.tabIndex = -1;
    const heading = element('h4', isArabic ? quote.arTitle : quote.title);
    heading.id = reading.id + '-title';
    reading.setAttribute('aria-labelledby', heading.id);
    reading.append(heading);
    const block = renderEvidence({ ...quote, name:null }, isArabic);
    const pronunciation = block.querySelector('.lesson-pronunciation');
    if (pronunciation) {
      const label = element('strong', 'Pronunciation');
      label.className = 'lesson-recital-label';
      pronunciation.before(label);
    }
    const cite = element('cite');
    const link = element('a', isArabic ? quote.arName : quote.name);
    link.href = quote.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    cite.append(link);
    block.append(cite);
    reading.append(block);
    return reading;
  }

  function linkToRecital(key, isArabic) {
    const links = element('div');
    links.className = 'lesson-related lesson-recital-jump';
    const button = element('button', isArabic ? 'اقرأ التشهد' : 'Read the Tashahhud');
    button.type = 'button';
    button.setAttribute('aria-controls', 'recite-' + key);
    button.addEventListener('click', () => {
      const reader = document.getElementById(button.getAttribute('aria-controls'));
      reader?.focus({ preventScroll:true });
      reader?.scrollIntoView({ block:'start', behavior:'instant' });
    });
    links.append(button);
    return links;
  }

  function renderSection(section, isArabic, existingEvidence) {
    const card = element('section');
    card.className = 'lesson-section';
    card.dataset.localised = '';
    card.append(element('h3', isArabic ? section.arTitle : section.title));
    if (section.verses) {
      card.append(language(element('p', 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'), 'ar'));
      const verses = element('ol');
      verses.className = 'lesson-verses';
      for (const verse of section.verses) {
        const line = element('li');
        line.append(language(element('p', verse.ar), 'ar'));
        if (!isArabic) line.append(language(element('p', verse.en), 'en'));
        verses.append(line);
      }
      card.append(verses);
    } else {
      card.append(lessonText(isArabic ? section.ar : section.en, isArabic ? 'ar' : 'en'));
      if (section.recital) card.append(renderRecital(section.recital, isArabic));
      const quotes = section.evidence || existingEvidence;
      for (const proof of quotes || []) card.append(renderEvidence(proof, isArabic));
    }
    if (section.related?.length) {
      const links = element('div');
      links.className = 'lesson-related';
      for (const id of section.related) {
        const topic = window.SalahLessons.find(candidate => candidate.id === id);
        if (!topic) continue;
        const button = element('button', isArabic ? topic.arTitle : topic.title);
        button.type = 'button';
        button.addEventListener('click', () => open(topic, null, isArabic));
        links.append(button);
      }
      card.append(links);
    }
    if (section.comparisons?.length) card.append(renderComparisons(section.comparisons, isArabic));
    if (section.refs?.length) card.append(referencePanel(section.refs, isArabic));
    return card;
  }

  function open(topic, button, isArabic) {
    if (button) {
      activeTopic = button;
      topicListScroll = window.scrollY;
    }
    title.textContent = isArabic ? topic.arTitle : topic.title;
    const evidence = window.SalahLessonEvidence[topic.id];
    content.replaceChildren(...topic.sections.map((section, i) => renderSection(section, isArabic, evidence?.[i])));
    if (!isArabic && content.querySelector('.lesson-pronunciation')) content.prepend(window.SalahRemembrance.pronunciationHelp());
    const recitals = new Set(topic.sections.map(section => section.recital).filter(Boolean));
    for (const key of recitals) content.prepend(linkToRecital(key, isArabic));
    index.hidden = true;
    article.hidden = false;
    window.scrollTo({ top:0, behavior:'instant' });
    title.focus({ preventScroll:true });
  }

  function close() {
    if (article.hidden) return false;
    article.hidden = true;
    index.hidden = false;
    activeTopic?.focus({ preventScroll:true });
    window.scrollTo({ top:topicListScroll, behavior:'instant' });
    return true;
  }

  function topicButton(topic, isArabic) {
    const button = element('button');
    button.className = 'learn-topic';
    button.type = 'button';
    button.dataset.topic = topic.id;
    const chevron = element('span', isArabic ? '‹' : '›');
    chevron.setAttribute('aria-hidden', 'true');
    button.append(element('strong', isArabic ? topic.arTitle : topic.title),
      element('small', isArabic ? topic.arDescription : topic.description), chevron);
    button.addEventListener('click', () => open(topic, button, isArabic));
    return button;
  }

  function readerButton(id, title, description, isArabic) {
    const button = element('button');
    button.id = id;
    button.className = 'learn-topic';
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    const arrow = element('span', isArabic ? '‹' : '›');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(element('strong', title), element('small', description), arrow);
    return button;
  }

  function init(isArabic) {
    const guide = document.getElementById('fastingGuide');
    const heading = element('h3', isArabic ? 'من سنن الصيام' : 'Fasting practices');
    heading.id = 'fastingGuideHeading';
    guide.append(heading, fastingGuide(isArabic, false));
    const directory = document.getElementById('learnTopics');
    const unlisted = new Map([...window.SalahLessons, fastingTopic].map(topic => [topic.id, topic]));
    for (const group of groups) {
      const list = element('div');
      list.className = 'learn-topics';
      if (group.id === 'remembrance') {
        list.append(
          readerButton('openRemembrance', isArabic ? 'أذكار الصباح والمساء' : 'Morning and evening adhkar',
            isArabic ? 'اختر الصباح أو المساء للقراءة' : 'Choose morning or evening to read', isArabic),
          readerButton('openGeneralRemembrance', isArabic ? 'الأذكار' : 'Remembrance',
            isArabic ? 'أذكار وأدعية عامة' : 'Dhikr and du‘as to say at any time', isArabic),
          readerButton('openOccasionRemembrance', isArabic ? 'أذكار المناسبات اليومية' : 'Adhkar by occasion',
            isArabic ? 'النوم والمسجد والطعام وغيرها' : 'Sleep, the mosque, meals and more', isArabic)
        );
      }
      for (const id of group.topics) {
        const topic = unlisted.get(id);
        if (!topic) continue;
        list.append(topicButton(topic, isArabic));
        unlisted.delete(id);
      }
      if (!list.childElementCount) continue;
      const section = element('section');
      const heading = element('h3', isArabic ? group.arTitle : group.title);
      heading.id = 'learn-group-' + group.id;
      section.setAttribute('aria-labelledby', heading.id);
      section.className = 'learn-group';
      section.append(heading, list);
      directory.append(section);
    }
    for (const topic of unlisted.values()) directory.append(topicButton(topic, isArabic));
  }

  document.getElementById('backToLearn').addEventListener('click', close);
  window.SalahLearn = { init, close, renderComparisons, referencePanel, fastingGuide };
})();
