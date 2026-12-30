(() => {
  'use strict';

  const proof = (name, ar, en, transliteration) => ({ name, ar, en, transliteration });
  const tawhid = 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ';
  const tawhidMeaning = 'None has the right to be worshipped except Allah alone, without partner. To Him belong the dominion and all praise, and He has power over all things.';
  const bowGlorifying = proof('Muslim 772','سُبْحَانَ رَبِّيَ الْعَظِيمِ',
    'Glory be to my Lord, the Magnificent.', 'Subhaana rabbiyal adheem.');
  const prostrationGlorifying = proof('Muslim 772','سُبْحَانَ رَبِّيَ الْأَعْلَى',
    'Glory be to my Lord, the Most High.', 'Subhaana rabbiyal a laa.');
  const bowForgiveness = proof('Al-Bukhari 794','سُبْحَانَكَ اللَّهُمَّ رَبَّنَا وَبِحَمْدِكَ، اللَّهُمَّ اغْفِرْ لِي',
    'Glory and praise be to You, O Allah, our Lord. O Allah, forgive me.', 'Subhaanaka Allaahumma rabbanaa wa bihamdik, Allaahummaghfir lee.');
  const muadhDua = proof('Abu Dawud 1522','اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ',
    'O Allah, help me remember You, thank You and worship You well.', 'Allaahumma a innee alaa dhikrika wa shukrika wa husni ibaadatik.');

  const tashahhud = Object.freeze({
    ...proof('Al-Bukhari 831',
      "التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ،\nالسَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ،\nالسَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ،\nأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
      "All greetings, prayers and good things belong to Allah.\nPeace, Allah’s mercy and His blessings be upon you, O Prophet.\nPeace be upon us and upon Allah’s righteous servants.\nI bear witness that none has the right to be worshipped except Allah and that Muhammad is His servant and Messenger.",
      "Attahiyyaatu lillaahi was salawaatu wat tayyibaat.\nAssalaamu alayka ayyuhan nabiyyu wa rahmatullaahi wa barakaatuh.\nAssalaamu alaynaa wa alaa ibaadillaahis saaliheen.\nAsh hadu an laa ilaaha illallaah, wa ash hadu anna Muhammadan abduhu wa rasooluh."),
    title:'Tashahhud', arTitle:'التشهد', arName:'البخاري ٨٣١', url:'https://sunnah.com/bukhari:831'
  });

  window.SalahLessonRecitals = Object.freeze({ tashahhud });

  window.SalahLessonEvidence = {
    wudu:[
      [
        proof('Muslim 226a','عَنْ حُمْرَانَ مَوْلَى عُثْمَانَ أَنَّ عُثْمَانَ … قَالَ: رَأَيْتُ رَسُولَ اللَّهِ ﷺ تَوَضَّأَ نَحْوَ وُضُوئِي هَذَا',
          'Humran, the freedman of Uthman, narrated that Uthman … said, “I saw Allah’s Messenger ﷺ perform wudu like this wudu of mine.”'),
        proof('Al-Bukhari 1','إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى','Actions are judged according to intentions, and each person will have what they intended.')
      ],
      [proof('Qur’an 5:6','يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا قُمْتُمْ إِلَى الصَّلَاةِ فَاغْسِلُوا وُجُوهَكُمْ وَأَيْدِيَكُمْ إِلَى الْمَرَافِقِ وَامْسَحُوا بِرُءُوسِكُمْ وَأَرْجُلَكُمْ إِلَى الْكَعْبَيْنِ',
        'You who believe, when you rise for prayer, wash your faces and hands and arms up to the elbows, wipe your heads and wash your feet up to the ankles.')],
      [
        proof('Muslim 234b','أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
          'I bear witness that none has the right to be worshipped except Allah alone without partner, and I bear witness that Muhammad is His servant and Messenger.', "Ash hadu an laa ilaaha illallaahu wahdahu laa shareeka lah, wa ash hadu anna Muhammadan abduhu wa rasooluh."),
        proof('Al-Tirmidhi 55','اللَّهُمَّ اجْعَلْنِي مِنَ التَّوَّابِينَ وَاجْعَلْنِي مِنَ الْمُتَطَهِّرِينَ','O Allah, make me one of those who repent and one of those who purify themselves.', "Allaahummaj alnee minat tawwaabeen, waj alnee minal mutatahhireen.")
      ],
      [
        proof('Al-Bukhari 135','لَا تُقْبَلُ صَلَاةُ مَنْ أَحْدَثَ حَتَّى يَتَوَضَّأَ','A person who breaks wudu needs to do it again for their prayer to be accepted.'),
        proof('Al-Nasa’i 444','مَنْ مَسَّ فَرْجَهُ فَلْيَتَوَضَّأْ','Whoever touches their private parts should perform wudu.'),
        proof('Muslim 360a','أَتَوَضَّأُ مِنْ لُحُومِ الْإِبِلِ؟ قَالَ: نَعَمْ فَتَوَضَّأْ مِنْ لُحُومِ الْإِبِلِ','“Should I perform wudu after eating camel meat?” He said, “Yes, perform wudu after eating camel meat.”')
      ]
    ],
    prayer:[
      [proof('Al-Bukhari 631','صَلُّوا كَمَا رَأَيْتُمُونِي أُصَلِّي','Pray as you have seen me pray.')],
      [
        proof('Al-Bukhari 756','لَا صَلَاةَ لِمَنْ لَمْ يَقْرَأْ بِفَاتِحَةِ الْكِتَابِ','There is no prayer for the person who does not recite the Opening of the Book.'),
        bowGlorifying, bowForgiveness,
        proof('Al-Bukhari 799','رَبَّنَا وَلَكَ الْحَمْدُ حَمْدًا كَثِيرًا طَيِّبًا مُبَارَكًا فِيهِ','Our Lord, all praise belongs to You, abundant, good and blessed praise.', "Rabbanaa wa lakal hamd, hamdan katheeran tayyiban mubaarakan feeh."),
        proof('Al-Bukhari 812','أُمِرْتُ أَنْ أَسْجُدَ عَلَى سَبْعَةِ أَعْظُمٍ: عَلَى الْجَبْهَةِ، وَأَشَارَ بِيَدِهِ عَلَى أَنْفِهِ، وَالْيَدَيْنِ وَالرُّكْبَتَيْنِ وَأَطْرَافِ الْقَدَمَيْنِ',
          'I was commanded to prostrate on seven points. The forehead, and he pointed to his nose, both hands, both knees and the ends of the feet.'),
        prostrationGlorifying,
        proof('Muslim 482','أَقْرَبُ مَا يَكُونُ الْعَبْدُ مِنْ رَبِّهِ وَهُوَ سَاجِدٌ فَأَكْثِرُوا الدُّعَاءَ','A servant is nearest to his Lord while prostrating, so make abundant supplication.'),
        proof('Abu Dawud 874','رَبِّ اغْفِرْ لِي، رَبِّ اغْفِرْ لِي',
          'My Lord, forgive me. My Lord, forgive me.', 'Rabbighfir lee, rabbighfir lee.'),
        proof('Al-Bukhari 3370','اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
          'O Allah, honour Muhammad and the family of Muhammad as You honoured Ibrahim and the family of Ibrahim. You are Praiseworthy, Glorious. O Allah, bless Muhammad and the family of Muhammad as You blessed Ibrahim and the family of Ibrahim. You are Praiseworthy, Glorious.', "Allaahumma salli alaa Muhammadin wa alaa aali Muhammad, kamaa sallayta alaa Ibraaheema wa alaa aali Ibraaheem. Innaka hameedun majeed.\n\nAllaahumma baarik alaa Muhammadin wa alaa aali Muhammad, kamaa baarakta alaa Ibraaheema wa alaa aali Ibraaheem. Innaka hameedun majeed.")
      ],
      [proof('Al-Bukhari 757','ارْجِعْ فَصَلِّ فَإِنَّكَ لَمْ تُصَلِّ … ثُمَّ ارْكَعْ حَتَّى تَطْمَئِنَّ رَاكِعًا',
        'Go back and pray, for you have not prayed … then bow until you are at ease in the bowing position.')]
    ],
    travel:[
      [
        proof('Qur’an 4:101','وَإِذَا ضَرَبْتُمْ فِي الْأَرْضِ فَلَيْسَ عَلَيْكُمْ جُنَاحٌ أَنْ تَقْصُرُوا مِنَ الصَّلَاةِ','When you travel through the land, there is no blame on you for shortening the prayer.'),
        proof('Muslim 686a','صَدَقَةٌ تَصَدَّقَ اللَّهُ بِهَا عَلَيْكُمْ فَاقْبَلُوا صَدَقَتَهُ','It is a gift that Allah has given you, so accept His gift.'),
        proof('Al-Bukhari 1102','صَحِبْتُ رَسُولَ اللَّهِ ﷺ فَكَانَ لَا يَزِيدُ فِي السَّفَرِ عَلَى رَكْعَتَيْنِ وَأَبَا بَكْرٍ وَعُمَرَ وَعُثْمَانَ كَذَلِكَ',
          'I accompanied Allah’s Messenger ﷺ and he did not pray more than two rak’ahs [in the prayers he shortened while travelling]. Abu Bakr, Umar and Uthman did the same.')
      ],
      [],
      [proof('Abu Dawud 1235','أَقَامَ رَسُولُ اللَّهِ ﷺ بِتَبُوكَ عِشْرِينَ يَوْمًا يَقْصُرُ الصَّلَاةَ','Allah’s Messenger ﷺ stayed in Tabuk for twenty days, shortening the prayer.')],
      [
        proof('Muslim 706a','جَمَعَ رَسُولُ اللَّهِ ﷺ فِي غَزْوَةِ تَبُوكَ بَيْنَ الظُّهْرِ وَالْعَصْرِ وَبَيْنَ الْمَغْرِبِ وَالْعِشَاءِ',
          'On the Tabuk expedition, Allah’s Messenger ﷺ joined Dhuhr with Asr and joined Maghrib with Isha.'),
        proof('Muslim 705d','جَمَعَ رَسُولُ اللَّهِ ﷺ بَيْنَ الظُّهْرِ وَالْعَصْرِ وَالْمَغْرِبِ وَالْعِشَاءِ بِالْمَدِينَةِ فِي غَيْرِ خَوْفٍ وَلَا مَطَرٍ',
          'Allah’s Messenger ﷺ joined Dhuhr with Asr and Maghrib with Isha in Madinah without fear or rain.')
      ]
    ],
    tayammum:[
      [
        proof('Qur’an 5:6','فَلَمْ تَجِدُوا مَاءً فَتَيَمَّمُوا صَعِيدًا طَيِّبًا فَامْسَحُوا بِوُجُوهِكُمْ وَأَيْدِيكُمْ مِنْهُ',
          'If you find no water, use clean earth and wipe your faces and hands with it.'),
        proof('Al-Bukhari 335','جُعِلَتْ لِيَ الْأَرْضُ مَسْجِدًا وَطَهُورًا','The earth was made for me a place to pray and a means to purify.')
      ],
      [
        proof('Abu Dawud 334','فَتَيَمَّمْتُ ثُمَّ صَلَّيْتُ بِأَصْحَابِي الصُّبْحَ','So I performed tayammum and then led my companions in the dawn prayer.')
      ],
      [proof('Muslim 368a','إِنَّمَا كَانَ يَكْفِيكَ أَنْ تَقُولَ بِيَدَيْكَ هَكَذَا … ثُمَّ مَسَحَ الشِّمَالَ عَلَى الْيَمِينِ وَظَاهِرَ كَفَّيْهِ وَوَجْهَهُ',
        'It would have been enough to do this with your hands … then he wiped his right with his left, the backs of his hands and his face.')],
      [proof('Al-Tirmidhi 124','إِنَّ الصَّعِيدَ الطَّيِّبَ طَهُورُ الْمُسْلِمِ وَإِنْ لَمْ يَجِدِ الْمَاءَ عَشْرَ سِنِينَ، فَإِذَا وَجَدَ الْمَاءَ فَلْيُمِسَّهُ بَشَرَتَهُ',
        'Clean earth is a means of purification for a Muslim even if he finds no water for ten years. When he finds water, he should apply it to his skin.')]
    ],
    'without-purification':[
      [],
      [
        proof('Al-Bukhari 336','فَأَدْرَكَتْهُمُ الصَّلَاةُ وَلَيْسَ مَعَهُمْ مَاءٌ فَصَلَّوْا بِغَيْرِ وُضُوءٍ','The time for prayer came while they had no water, so they prayed without wudu.'),
        proof('Qur’an 2:286','لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا','Allah tasks no soul beyond its capacity.'),
        proof('Al-Bukhari 7288','وَإِذَا أَمَرْتُكُمْ بِأَمْرٍ فَأْتُوا مِنْهُ مَا اسْتَطَعْتُمْ','When I command you to do something, do as much of it as you are able.')
      ]
    ],
    remembrance:[
      [
        proof('Al-Bukhari 744','اللَّهُمَّ بَاعِدْ بَيْنِي وَبَيْنَ خَطَايَايَ كَمَا بَاعَدْتَ بَيْنَ الْمَشْرِقِ وَالْمَغْرِبِ، اللَّهُمَّ نَقِّنِي مِنْ خَطَايَايَ كَمَا يُنَقَّى الثَّوْبُ الْأَبْيَضُ مِنَ الدَّنَسِ، اللَّهُمَّ اغْسِلْنِي مِنْ خَطَايَايَ بِالثَّلْجِ وَالْمَاءِ وَالْبَرَدِ',
          'O Allah, put distance between me and my sins as You put distance between east and west. Cleanse me of my sins as a white garment is cleansed of dirt. Wash me of my sins with snow, water and hail.', "Allaahumma baa id baynee wa bayna khataayaaya kamaa baa adta baynal mashriqi wal maghrib. Allaahumma naqqinee min khataayaaya kamaa yunaqqath thawbul abyadu minad danas. Allaahummaghsilnee min khataayaaya bith thalji wal maa i wal barad."),
        proof('Abu Dawud 775','سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَهَ غَيْرُكَ',
          'Glory and praise be to You, O Allah. Blessed is Your name and exalted is Your majesty. None has the right to be worshipped except You.',
          'Subhaanaka Allaahumma wa bihamdik, wa tabaarakasmuk, wa ta aalaa jadduk, wa laa ilaaha ghayruk.')
      ],
      [
        bowGlorifying, bowForgiveness,
        proof('Muslim 487','سُبُّوحٌ قُدُّوسٌ رَبُّ الْمَلَائِكَةِ وَالرُّوحِ',
          'Perfectly Glorified, Perfectly Holy, Lord of the angels and the Spirit.', 'Subboohun quddoosun rabbul malaa ikati war rooh.')
      ],
      [
        prostrationGlorifying,
        proof('Muslim 483','اللَّهُمَّ اغْفِرْ لِي ذَنْبِي كُلَّهُ دِقَّهُ وَجِلَّهُ، وَأَوَّلَهُ وَآخِرَهُ، وَعَلَانِيَتَهُ وَسِرَّهُ',
          'O Allah, forgive all my sins, the small and the great, the first and the last, the open and the secret.', "Allaahummaghfir lee dhanbee kullah, diqqahu wa jillah, wa awwalahu wa aakhirah, wa alaaniyatahu wa sirrah."),
        proof('Muslim 482','أَقْرَبُ مَا يَكُونُ الْعَبْدُ مِنْ رَبِّهِ وَهُوَ سَاجِدٌ فَأَكْثِرُوا الدُّعَاءَ','A servant is nearest to his Lord while prostrating, so make abundant supplication.')
      ],
      [
        proof('Muslim 588a','اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ جَهَنَّمَ، وَمِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ، وَمِنْ شَرِّ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ',
          'O Allah, I seek refuge in You from the punishment of Hell, the punishment of the grave, the trials of life and death, and the evil trial of the False Messiah.', "Allaahumma innee a oodhu bika min adhaabi jahannam, wa min adhaabil qabr, wa min fitnatil mahyaa wal mamaat, wa min sharri fitnatil maseehid dajjaal."),
        proof('Al-Bukhari 834','اللَّهُمَّ إِنِّي ظَلَمْتُ نَفْسِي ظُلْمًا كَثِيرًا، وَلَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ، فَاغْفِرْ لِي مَغْفِرَةً مِنْ عِنْدِكَ وَارْحَمْنِي، إِنَّكَ أَنْتَ الْغَفُورُ الرَّحِيمُ',
          'O Allah, I have wronged myself greatly, and none forgives sins except You. Grant me forgiveness from You and have mercy on me. You are the Forgiving, the Merciful.', "Allaahumma innee dhalamtu nafsee dhulman katheeran, wa laa yaghfirudh dhunooba illaa ant. Faghfir lee maghfiratan min indik, warhamnee. Innaka antal ghafoorur raheem."),
        muadhDua
      ],
      [
        proof('Muslim 591','أَسْتَغْفِرُ اللَّهَ … اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
          'I ask Allah to forgive me … O Allah, You are Peace and from You comes peace. Blessed are You, Possessor of majesty and honour.', "Astaghfirullaah. Allaahumma antas salaamu wa minkas salaam, tabaarakta yaa dhal jalaali wal ikraam."),
        proof('Al-Bukhari 844',tawhid+'، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
          tawhidMeaning+' O Allah, none can hold back what You give, and none can give what You hold back. Before You, a person’s wealth and rank cannot benefit them.', "Laa ilaaha illallaahu wahdahu laa shareeka lah, lahul mulku wa lahul hamdu wa huwa alaa kulli shay in qadeer. Allaahumma laa maani a limaa aatayt, wa laa mu tiya limaa mana t, wa laa yanfa u dhal jaddi minkal jadd."),
        proof('Muslim 597a','سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَاللَّهُ أَكْبَرُ … '+tawhid,
          'Glory be to Allah, praise belongs to Allah, and Allah is the Greatest … '+tawhidMeaning, "Subhaanallaah. Wal hamdu lillaah. Wallaahu akbar. Laa ilaaha illallaahu wahdahu laa shareeka lah, lahul mulku wa lahul hamdu wa huwa alaa kulli shay in qadeer.")
      ]
    ],
    'al-mulk':[
      [
        proof('Abu Dawud 1400','سُورَةٌ مِنَ الْقُرْآنِ ثَلَاثُونَ آيَةً شَفَعَتْ لِرَجُلٍ حَتَّى غُفِرَ لَهُ، وَهِيَ تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ',
          'A surah from the Qur’an of thirty verses interceded for a man until he was forgiven. It is the surah that begins, “Blessed is the One in whose hand is all dominion.”'),
        { ...proof('An-Nasa’i · A report from Ibn Mas‘ud','عَنْ عَبْدِ اللَّهِ بْنِ مَسْعُودٍ قَالَ: مَنْ قَرَأَ ﴿تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ﴾ كُلَّ لَيْلَةٍ مَنَعَهُ اللَّهُ بِهَا مِنْ عَذَابِ الْقَبْرِ',
          'Abdullah ibn Mas‘ud said that Allah protects the person who recites Surah Al-Mulk every night from the punishment of the grave.'),
          arName:'النسائي · أثر عبد الله بن مسعود' },
        proof('Al-Tirmidhi 2892','كَانَ لَا يَنَامُ حَتَّى يَقْرَأَ الم تَنْزِيلُ وَتَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ',
          'He did not go to sleep until he had recited Alif Lam Mim Tanzil and Tabaraka Alladhi Bi-Yadihi al-Mulk.')
      ]
    ]
  };
})();
