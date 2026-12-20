const base = {
  depix: {
    key: 'depix', name: 'DePiX.Center', brandA: 'DePiX', brandB: '.Center', tagline: 'Pix ↔ DePiX e Liquid',
    title: 'Pix <em>↔</em> DePiX e Liquid', subtitle: 'A ponte entre o Pix e o universo digital.',
    intro: 'Explore uma experiência integrada para conversão entre Pix e DePiX na rede Liquid, com uma área de acompanhamento dos seus ativos.',
    cta: 'Criar conta', app: 'Aplicação', appDesc: 'Explore a conversão entre Pix, DePiX e Liquid numa experiência integrada.',
    features: [['swap','Conversão inteligente','Explore a conversão nas duas direções.','converter'],['layers','Ecossistema integrado','Pix, DePiX e Liquid em uma única experiência.','ativos'],['shield','Segurança e controle','Acompanhe as etapas e os estados da operação.','seguranca'],['grid','Uso versátil','Consulte a carteira, ativos e histórico.','carteira']],
    nav: [['home','Aplicação','inicio'],['swap','Converter','converter'],['wallet','Carteira','carteira'],['list','Transações','transacoes'],['layers','Ativos','ativos'],['file','Extrato','extrato'],['settings','Configurações','configuracoes']],
    authTitle: 'Acesse sua conta', authIntro: 'Entre ou crie uma conta para explorar Pix, DePiX e Liquid.',
    color:'#00d9c0', meta: 'Explore a experiência DePiX.Center para Pix, DePiX e Liquid.'
  },
  wallet: {
    key: 'wallet', name: 'AtlasWallet', brandA: 'Atlas', brandB: 'Wallet', tagline: 'Carteira digital',
    title: 'Sua carteira<br>no ecossistema<br><em>AtlasCore</em>', subtitle: 'Seus ativos. Uma experiência integrada.',
    intro: 'Explore seus ativos digitais, redes e aplicações do ecossistema AtlasCore em uma interface intuitiva.',
    cta: 'Criar conta', app: 'Minha Carteira', appDesc: 'Acompanhe seus ativos e conexões digitais.',
    features: [['shield','Segurança e controle','Acompanhe seus ativos em uma interface dedicada.','seguranca'],['layers','Multirrede','Visualize redes e ativos previstos para o ecossistema.','ativos'],['bolt','Integração AtlasCore','Descubra as aplicações conectadas ao ecossistema.','aplicacoes']],
    nav: [['wallet','Carteira','inicio'],['layers','Ativos','ativos'],['activity','Atividade','atividade'],['grid','Aplicações','aplicacoes'],['settings','Configurações','configuracoes']],
    authTitle: 'Entrar na AtlasWallet', authIntro: 'Acesse a experiência de sua carteira digital.',
    color:'#18d4fa', meta: 'Explore a carteira digital do ecossistema AtlasCore.'
  },
  pagar: {
    key: 'pagar', name: 'PagarPix', brandA: 'Pagar', brandB: 'Pix', tagline: 'PIX para negócios',
    title: 'Receba por <em>PIX</em><br>com eficiência,<br>controle e segurança', subtitle: 'Cobranças e pagamentos para seu negócio.',
    intro: 'Uma experiência de gestão de cobranças PIX, links de pagamento e atividade, pensada para empreendedores, lojas e prestadores de serviços.',
    cta: 'Criar conta', app: 'Painel do Negócio', appDesc: 'Gerencie cobranças, links de pagamento e acompanhe a atividade.',
    features: [['qr','Cobranças via PIX','Explore a criação e o acompanhamento de cobranças.','cobrancas'],['link','Links de pagamento','Conheça a experiência de compartilhamento de cobranças.','links'],['chart','Gestão completa','Organize cobranças, pagamentos e atividade.','atividade'],['layers','Integração e automação','Conheça os fluxos previstos para seu negócio.','integracoes']],
    nav: [['home','Painel','inicio'],['qr','Cobranças','cobrancas'],['link','Links de pagamento','links'],['activity','Atividade','atividade'],['layers','Integrações','integracoes'],['settings','Configurações','configuracoes']],
    authTitle: 'Acesse sua conta no PagarPix', authIntro: 'Explore cobranças, links de pagamento e a atividade do seu negócio.',
    color:'#18ec98', meta: 'Conheça a experiência PagarPix para cobranças PIX e gestão empresarial.'
  }
};
export const getBrand = key => base[key];
