export const faculty = /** @satisfies {{ photo: import('$app/types').AssetPath } & Record<string, unknown>} */ ({
  name: 'Pongsun Bunditsakulchai',
  nameThai: 'ผศ. ดร. พงษ์สันธ์ บัณฑิตสกุลชัย',
  role: 'Assistant Professor, Transportation Engineering',
  note: 'Deputy Head of Department for Student Affairs',
  photo: 'media/team/pbc.png',
  email: 'Pongsun.B@chula.ac.th',
  office: 'CE Building, Room 527',
  phone: '0-2218-7857',
  links: [
    {
      label: 'Google Scholar',
      href: 'https://scholar.google.com/citations?hl=en&user=oLV6IeQAAAAJ'
    },
    {
      label: 'ResearchGate',
      href: 'https://www.researchgate.net/profile/Pongsun-Bunditsakulchai-2'
    },
    {
      label: 'Department profile',
      href: 'https://civil.eng.chula.ac.th/web/pongsun-bunditsakulchai/'
    }
  ],
  bio: 'Assistant Professor in Transportation Engineering at the Department of Civil Engineering, Chulalongkorn University. Research in logistics and supply-chain management, sustainable urban development, transportation economics and policy, multi-regional input-output analysis, and spatial CGE modelling.',
  degrees: [
    'Ph.D. (Information Science), Tohoku University, Japan (2006)',
    'M.S. (Information Science), Tohoku University, Japan (2003)',
    'B.Eng. (Civil Engineering), Chulalongkorn University, Thailand (2000)'
  ]
});

export const students = /** @satisfies {({ photo: import('$app/types').AssetPath } & Record<string, unknown>)[]} */ ([
  {
    name: 'Chenwit Chanthimakorn',
    research:
      'Estimation of Economic Commodity Supply Chain in Thailand Using Global Positioning System Data',
    email: 'thew5211@gmail.com',
    photo: 'media/team/chenwit.jpg'
  },
  {
    name: 'Inthanon Chatchaipolrat',
    research:
      'Development of Temporal Travel Demand Model in Nakhon Ratchasima Municipality Using Machine Learning',
    email: 'inthanon123fuji@gmail.com',
    photo: 'media/team/inthanon.jpg'
  },
  {
    name: 'Jirasin Chaiyo',
    research:
      'Integrated Mobile Data Analytics for Multimodal OD Matrix Estimation in Thailand',
    email: 'jirasinchaiyo08@gmail.com',
    photo: 'media/team/jirasin.jpg'
  },
  {
    name: 'Myat Mon Win',
    research: 'TOD-Based Typology of MRT Blue Line Station Areas in Bangkok',
    email: 'myatmonwin44@gmail.com',
    photo: 'media/team/myatmon.jpg'
  },
  {
    name: 'Nanda Kyaw Win',
    research:
      'An exposure-consequence assessment of public transport network vulnerability under pluvial flooding in the Bangkok Metropolitan Region',
    email: 'nandakyawwin2012@gmail.com',
    photo: 'media/team/nanda.jpg'
  },
  {
    name: 'Punnawit Numsangwanich',
    research:
      'Evaluating the Role of Built Environment and Pedestrian Path Quality in Public Transit Access',
    email: 'punnawit.num@gmail.com',
    photo: 'media/team/punnawit.jpg'
  },
  {
    name: 'Tinnaphop Wongwattaporn',
    research:
      'Non-Survey Based Disaggregation of Transportation Sectors for Multi-Regional Economic Analysis',
    email: 't.wongwattaporn@gmail.com',
    photo: 'media/team/tinnaphop.jpg'
  },
  {
    name: 'Yossawat Raksayos',
    research:
      'Spatiotemporal Service Quality Assessment of Category 1 Public Buses in Bangkok Using Historical GPS Trajectory Data',
    email: 'yossawat98@gmail.com',
    photo: 'media/team/yossawat.jpg'
  }
]);

export const alumni = [
  {
    name: 'Khundech Puntupo',
    year: '2026',
    thesis:
      'Provincial Origin-Destination Matrix Estimation from Highway Traffic Counts Using a Neural Network Route Choice Model',
    report:
      'https://www.dropbox.com/scl/fi/5kc8qyxjhbyciyuyaq51v/FinalReport_KhundechPuntupo.pdf?rlkey=tbuioy3g95foh5yz7bfuqeoaf&dl=0'
  },
  {
    name: 'Saharath Nimmansophon',
    year: '2023',
    thesis:
      'Influence of Values and Interventions for Encouraging the Use of Public Transport on the Travel Behavioral Shift among University Employees',
    report:
      'https://www.dropbox.com/scl/fi/lq7rqn3k6yd5kl298l4xa/FinalReport_SaharathNimmansophon.pdf?rlkey=xg248fa4sf2tle9mmm0cnpbn9&dl=0'
  },
  {
    name: 'Jomphol Phetcharavut',
    year: '2022',
    thesis: 'Development of Modal Choice Model from Indirect Travel Survey Using Mobile Data',
    report:
      'https://www.dropbox.com/scl/fi/0siiclnwo0ol3p4r3gwoa/FinalReport_JompholPhetcharavut.pdf?rlkey=sk5o19zip7b1d9v99w7b6icyk&dl=0'
  },
  {
    name: 'Nattakarn Surangsrirout',
    year: '2022',
    thesis: 'Public Transport Accessibility Index for Bangkok and Its Application',
    report:
      'https://www.dropbox.com/scl/fi/4bjjr95day3czsdechf8n/FinalReport_NattakarnSurangsrirout.pdf?rlkey=kx5cs75a7wnc76nqfgwudz930&dl=0'
  },
  {
    name: 'Sandar Win',
    year: '2020',
    thesis: 'Analysis of Demand on Shared Mobility Packages in University Campus',
    report:
      'https://www.dropbox.com/scl/fi/9fu864rjsmkl9j41s8zdy/FinalReport_SandarWin.pdf?rlkey=6ucnuak4c1jurkcvixpfi9pon&dl=0'
  },
  {
    name: 'Weerachai Sotananan',
    year: '2020',
    thesis:
      'Modeling Vehicle-Sharing Choice Behavior: A Case Study of Motorcycle Taxi Users in Bangkok',
    report:
      'https://www.dropbox.com/scl/fi/93wu0lm82agp727snm1ny/FinalReport_WeerachaiSotananan.pdf?rlkey=6dw0zfmx2v231x7r41jsu275l&dl=0'
  }
];
