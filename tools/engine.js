// Two alternatives per voice + four other scene-specific lines per round.
// All interpolation is plain text, including dollar signs and braces in the input.
const voices = {
  xiaohongshu: [
    ['{t}｜一页轻快的小记','把{t}装进今天的相册'],
    ['{t}｜计划写满一页，执行全靠临场发挥','我的{t}计划，主打一个机动灵活'],
    ['关于{t}，只留重点','{t}｜一份简明笔记'],
    ['{t}，给忙碌的一周留个逗号','{t}｜允许自己慢一点'],
    ['{t}，今天就出发','{t}｜把想做的事变成行动']
  ],
  douyin: [
    ['镜头里的{t}，从这一秒开始','用一条短片记下{t}'],
    ['{t}，到底是谁先出的主意？','挑战{t}，先把偶像包袱放下'],
    ['{t}，直接看现场','一个镜头，记录{t}'],
    ['{t}，把音量调小一点看','留给自己的一分钟：{t}'],
    ['{t}，倒数三声就开始！','挑战开始！这一次是{t}']
  ],
  moments: [
    ['把今天留给{t}。','生活里新添了一页，写着{t}。'],
    ['{t}。今日份朋友圈素材已交。','{t}。文案没想好，先发为敬。'],
    ['{t}。','今日留影，{t}。'],
    ['{t}，这片刻值得慢慢收藏。','{t}。给今天留一点温柔的余地。'],
    ['说走就走，说做就做。{t}！','{t}，今天也有认真奔赴想要的生活！']
  ],
  product: [
    ['来认识一下{t}。','今天想和你分享{t}。'],
    ['别急着划走，先和{t}打个招呼。','给{t}留个出场的机会吧。'],
    ['{t}，现已登场。','这次介绍的是{t}。'],
    ['愿{t}陪你度过一个轻松的下午。','希望{t}能让你手头的事，轻松一点。'],
    ['{t}，等你上手一试！','今天就来体验{t}吧！']
  ],
  blessing: [
    ['{t}，愿喜悦像春天一样准时到来。','{t}，祝好消息一路向你奔来。'],
    ['{t}，祝你烦恼掉线，快乐满格！','{t}，祝你的好运不设每日上限！'],
    ['{t}，愿一切顺意。','{t}，平安喜乐。'],
    ['{t}，愿你有人惦念，也有独处的自在。','{t}，愿你每个寻常日子都有小小的惊喜。'],
    ['{t}，祝你乘风向前，所愿皆成！','{t}，愿你带着热爱去更远的地方！']
  ],
  slogan: [
    ['{t}，向新而生。','{t}，每天一点新鲜感。'],
    ['{t}，快乐不打烊。','{t}，欢迎临时起意。'],
    ['{t}，恰到好处。','{t}，回归简单。'],
    ['{t}，给生活留白。','{t}，陪你慢慢来。'],
    ['{t}，全力以赴！','{t}，向下一站出发！']
  ]
};
const ideas = {
  xiaohongshu: ['和我一起看看{t}','{t}｜从哪里开始？','{t}，我最想记录的瞬间','写给想尝试{t}的你','{t}｜不赶时间的打开方式','从一个念头到{t}','{t}，给自己的小小计划','收藏夹里的{t}'],
  douyin: ['{t}，你会怎么选？','来看看{t}的另一面','如果用三个镜头拍{t}','{t}，哪一秒让你停了下来？','{t}，和想象中一样吗？','换个角度看{t}','跟着镜头走进{t}','{t}，你最关心哪一步？'],
  moments: ['{t}，记在这里。','今日关键词：{t}。','{t}。想把这一刻分享给你。','给这一天起个名字，叫{t}。','{t}，值得写进日记。','此刻的心情，藏在{t}里。','日常碎片：{t}。','{t}，想留着以后再看。'],
  product: ['想试试{t}吗？','这就是{t}，期待听到你的使用感受。','{t}。你最想用它做什么？','欢迎体验{t}，也欢迎说说你的想法。','把{t}放进日常，看看会有什么变化。','先从一次体验开始，认识{t}。','{t}，邀请你来试一试。','分享一件新作品，{t}。'],
  blessing: ['{t}，祝你日日都有值得期待的事。','{t}，愿你眼里一直有光。','{t}，愿身边的人和事都让你安心。','{t}，愿你常常开怀大笑。','{t}，愿想见的人都在身边。','{t}，愿你一路走来收获满满。','{t}，愿好事一件接着一件。','{t}，祝你从容自在，得偿所愿。'],
  slogan: ['{t}，从今天开始。','{t}，为喜欢而来。','{t}，让灵感落地。','{t}，由你定义。','{t}，自在每一天。','{t}，把热爱带在身边。','{t}，留住每一刻。','{t}，下一步由你。']
};
export function drafts({scene, tone, topic, detail}, page = 0) {
  const t = topic.trim().replace(/[。，！？!?,.]+$/u, '') || topic.trim();
  if (!t) return [];
  const lines = [...voices[scene][tone], ...ideas[scene].slice(4*(page%2),4*(page%2)+4)];
  // Give the second batch two new voice-specific alternatives, too.
  const leads = ['随手记','今日份快乐','简记','给自己的一句话','行动派日记'];
  return lines.map((line,index) => {
    const body = line.replace('{t}', () => t);
    const extra = detail.trim();
    const title = page%2 && index<2 ? leads[tone]+'｜'+body : body;
    return extra ? title+'\n'+extra : title;
  });
}
const formats = [
  '用一个短标题开头。分段展开，每段只讲一个重点，结尾给出下一步建议。',
  '按执行顺序编号，逐步说明操作、前置条件和如何确认完成。',
  '使用 Markdown 表格，按任务确定列名和单位，缺失数据用「待确认」标记。',
  '写明运行环境和依赖，提供可运行代码、关键注释、正常用例与边界用例，并标明哪些测试尚未执行。',
  '逐页给出标题、一个核心观点、支撑材料和配图建议。最后一页总结行动项。',
  '只输出合法的 JSON 对象，属性名使用双引号，不使用代码围栏、注释或尾随逗号。'
];
export function promptFor({task, audience, format, constraints}) {
  if (!task.trim()) return '';
  return [
    '请完成以下任务。\n'+task.trim(),
    audience.trim() && '目标读者\n'+audience.trim(),
    '交付要求\n'+formats[format],
    constraints.trim() && '补充条件\n'+constraints.trim(),
    '核对事实与限制。不要编造数据、引文或来源。关键信息不足时，先提出必要的澄清问题。'
  ].filter(Boolean).join('\n\n');
}
export function clean(input, options) {
  let lines = input.replace(/\r\n?/g,'\n').split('\n');
  if (options.trim) lines = lines.map(x => x.trim());
  if (options.spaces) lines = lines.map(x => x.replace(/[ \t\u3000]+/gu,' '));
  if (options.empty) lines = lines.filter(x => x.trim().length);
  if (options.dedup) lines = [...new Set(lines)];
  return lines.join('\n');
}
export function count(input) {
  return [Array.from(input).length+' 字符', (input.match(/\p{Script=Han}/gu) || []).length+' 汉字',
    (input.match(/[A-Za-z]+(?:['’-][a-zA-Z]+)*/g) || []).length+' 英文词',
    (input ? input.split('\n').length : 0)+' 行'].join(' · ');
}
