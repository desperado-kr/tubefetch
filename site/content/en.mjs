import { SAMPLE as S } from '../config.mjs';

export default {
  home: {
    title: 'Video Downloader: Save Links as MP4 or MP3 | TubeFetch',
    description: 'Paste a TikTok, Instagram Reels or YouTube link and save it as an MP4 video or MP3 audio file. Works in the browser with no install and no account.',
    h1: ['Paste a video link,', 'get the file'],
    sub: 'Save TikTok, Instagram Reels and YouTube links as MP4 video or MP3 audio. Nothing to install, no account to make.'
  },
  ui: {
    skip: 'Skip to content', menu: 'Menu', language: 'Language', theme: 'Switch between light and dark',
    nav: { how: 'How it works', formats: 'Formats', faq: 'Questions' },
    otherLang: 'This page is available in English', otherLangGo: 'View in English', close: 'Close',
    inputLabel: 'Video link', placeholder: 'Paste a video link', paste: 'Paste link', clear: 'Clear', submit: 'Find video',
    siteHelp: 'How to copy', siteBlocked: 'Not working now',
    sites: { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' },
    inApp: 'Files may not save while this page is open inside another app. Open it in Chrome or Safari.',
    scene: { label: 'Opening video', play: 'Play', pause: 'Pause', time: 'Time' },
    alt: 'A block made of video frames stacked in time order. Meadow, tree and sky colors run along its sides as stripes.'
  },
  app: {
    loading: 'Looking up the video', usual: 'This usually takes 10 to 20 seconds.', waking: 'Waking the server up. This can take about a minute.',
    getVideo: 'Save video', getAudio: 'Save sound only', more: 'Other sizes and formats',
    get: 'Get file', views: '{n} views', approx: 'about {size}', unit: '{n} MB', unitGb: '{n} GB',
    untitled: 'Untitled video',
    row: { original: 'Original MP4', h264: 'Plays on almost any device', newer: '{codec} video, may not play on some devices', video: 'Picture and sound', mp3: 'Converted to 320 kbps, plays anywhere', m4a: 'Original sound, smaller than the MP3', tooLarge: 'Over the 500 MB limit' },
    job: { queued: 'Waiting for a free slot', working: 'Fetching', converting: 'Packing the file', ready: 'Saving has started', readyHint: 'Check your downloads folder. If nothing happened, press the button again.', readyIos: 'It is under Downloads in the Files app. To move it to Photos, open the file, tap Share, then Save Video.', again: 'Save file', cancel: 'Cancel', close: 'Close', left: '{n} s left', leftMin: '{n} min left' },
    ad: { title: 'Ad', wait: 'Starts in {n} s', skip: 'Start now', cancel: 'Cancel' },
    history: { title: 'Recent videos', clear: 'Clear' },
    retry: 'Try again',
    errors: {
      empty: ['Add a link first', 'Copy the address of a video and paste it here.'],
      invalid_url: ['That is not a video link', 'Paste an address that starts with https://.'],
      blocked: ['The video site is blocking our server', 'Your link is fine. YouTube often refuses requests from cloud servers. It sometimes clears up, so try again later.'],
      restricted: ['This video needs a login', 'Private and age-restricted videos cannot be saved here.'],
      not_found: ['Video not found', 'It may have been deleted or moved.'],
      no_media: ['There is no video at this address', 'Use the address of the page where the video plays.'],
      unsupported: ['This site is not supported yet', 'Try a TikTok, Instagram or YouTube link.'],
      too_long: ['This video is over 3 hours', 'That is longer than the server can handle.'],
      too_large: ['The file is over 500 MB', 'Pick a lower resolution.'],
      too_many: ['Two files are already in progress', 'Try again when one of them is done.'],
      rate_limited: ['Too many requests', 'Try again in a minute.'],
      quota: ['Today’s download limit has been reached', 'The service is free, so there is a daily cap on how much it can send. It opens again within 24 hours.'],
      busy: ['The server is busy', 'Try again in a moment.'],
      gone: ['The file has been removed', 'Files are kept for 10 minutes. Press the save button again.'],
      offline: ['Could not reach the server', 'Check your connection and try again.'],
      failed: ['Could not fetch the video', 'If it keeps failing, try another resolution or another video.']
    }
  },
  how: {
    title: 'How it works',
    steps: [
      ['Copy the link', 'Tap the share button on the video, in the app or on the site, and copy the link.'],
      ['Paste it', 'Paste it at the top of this page and the search starts by itself. You can also copy the link and press Paste link.'],
      ['Save it', 'Press Save video or Save sound only. Open the list below them to choose a resolution yourself.']
    ],
    guidesTitle: 'Where to find the link on each site'
  },
  formats: {
    title: 'Which format to pick',
    caption: 'One 10 min 35 s video saved four ways',
    head: ['Format', 'Contains', 'Size', 'Good for'],
    rows: [
      ['MP4 1080p', 'Picture, sound', `${S.v1080} MB`, 'Watching on a large screen'],
      ['MP4 720p', 'Picture, sound', `${S.v720} MB`, 'Keeping on a phone'],
      ['MP3 320 kbps', 'Sound', `${S.mp3} MB`, 'Car stereos and players that only read MP3'],
      ['M4A', 'Sound', `${S.m4a} MB`, 'Almost everything else']
    ],
    note: 'The MP3 is more than twice the size of the M4A, but it does not sound better. The sound inside an online video is usually AAC at around 128 kbps, and converting it to MP3 cannot bring back what is already gone.',
    source: 'Official Big Buck Bunny upload on YouTube, measured in December 2026'
  },
  faq: {
    title: 'Questions',
    items: [
      ['Which sites work?', 'TikTok, Instagram Reels and posts, and YouTube. YouTube often blocks requests from cloud servers, so it does not always work. When it is blocked, the page tells you.'],
      ['Can I get 1080p or 4K?', 'You can get up to the resolution the video was uploaded in. If the original is 720p, 720p is the best there is. The limits are 4K (2160p), 3 hours of video and 500 MB per file.'],
      ['Do I need to install anything or sign up?', 'No. It runs in the browser on computers and phones, and it is free. The ads on the page pay for the server.'],
      ['Where does the file go?', 'On a computer or Android phone it goes to the browser’s downloads folder. On an iPhone it goes to Downloads in the Files app. From there, tap Share and then Save Video to move it to Photos.'],
      ['Do you keep a record?', 'Files are deleted within 10 minutes. The list of recent videos is stored only in your browser. The links you request can appear in server logs that are used to find errors.'],
      ['What about copyright?', 'Only save videos you have the right to save, such as your own uploads, Creative Commons videos, or videos the owner said you can download. Rules on private copies differ from country to country, and many sites forbid downloading in their terms. Reposting or selling someone else’s video infringes their rights.']
    ]
  },
  footer: {
    line: 'A web tool that saves video and sound from a link',
    clip: 'The video at the top of the home page is an excerpt from {link}. © 2008 Blender Foundation, {license}',
    ads: 'This site shows third-party ads.'
  },
  guide: { home: 'Home', label: 'Guides', updated: 'Checked {date}', try: 'Paste a link', more: 'More guides' },
  notFound: { title: 'Page not found', text: 'The address has changed or was typed incorrectly.', go: 'Go to the home page' },
  guides: {
    tiktok: {
      name: 'TikTok', teaser: 'Copying the link, and what to look for when you pick a resolution',
      title: 'How to Save TikTok Videos as MP4 or MP3 | TubeFetch',
      description: 'Where to copy a TikTok link in the app and on the web, how 1080p differs from the H.264 version, and how to save only the sound as MP3.',
      h1: 'How to save a TikTok video as a file',
      lead: 'Copy the link from the share button on a TikTok video and paste it into TubeFetch to get an MP4 or MP3. If the video is public, you do not need to log in.',
      sections: [
        { h: 'Copy the link', steps: ['Open the video in the TikTok app and tap the arrow (Share) at the bottom right.', 'Tap Copy link. On a computer you can copy the address from the address bar.', 'Paste it into TubeFetch and the search starts by itself.'], p: ['Short addresses that start with vm.tiktok.com or vt.tiktok.com work as they are.'] },
        { h: 'Picking a resolution', p: ['The higher TikTok resolutions sometimes exist only as HEVC video. iPhones and recent Android phones play it, but the player that comes with Windows may ask for an extra codec.', 'If you need a file that opens anywhere, pick the resolution marked H.264. The number is lower, but it is enough for a phone screen.', 'The file does not carry the TikTok logo that the app adds when you save from it. You still need permission to repost someone else’s video.'] },
        { h: 'Only the sound', p: ['Pick MP3 or M4A to extract exactly what you hear in the video, including speech and not only the background track.'] },
        { h: 'When it does not work', p: ['Videos from private accounts, age-restricted videos and deleted videos cannot be saved. If the link asks you to log in when you open it, TubeFetch cannot open it either.'] }
      ]
    },
    instagram: {
      name: 'Instagram Reels', teaser: 'Why public Reels and posts work, and what does not',
      title: 'How to Save Instagram Reels as MP4 from a Link | TubeFetch',
      description: 'How to copy the link of an Instagram Reel or video post and save it as MP4, and why private accounts and stories do not work.',
      h1: 'How to save an Instagram Reel as a file',
      lead: 'Copy the link from the share menu of a Reel and paste it into TubeFetch to get an MP4. The post has to be public, meaning people can see it without logging in.',
      sections: [
        { h: 'Copy the link', steps: ['Tap the paper plane (Share) on the Reel or post.', 'Tap Copy link. On a computer, open the post and copy the address from the address bar.', 'Paste it into TubeFetch and the search starts by itself.'], p: ['The address should start with instagram.com/reel/ or instagram.com/p/. If a post has several videos, you get the first one.'] },
        { h: 'What does not work', p: ['Posts from private accounts and stories can only be seen by people who are logged in, so they cannot be saved. TubeFetch never asks for an Instagram account. Be careful with similar sites that want your password.', 'Instagram also blocks servers for a while when it gets many requests in a short time. If a public post says it needs a login, try again in a few minutes.'] },
        { h: 'For your own Reels, use the app', p: ['Saving your own Reel from the menu in the Instagram app is quicker. Music you added when posting can be removed because of licensing.'] }
      ]
    },
    youtube: {
      name: 'YouTube', teaser: 'Why high resolutions take longer, and what to do when it says blocked',
      title: 'How to Save YouTube Videos as MP4 or MP3, and Why It Fails | TubeFetch',
      description: 'How to save a YouTube link as MP4 or MP3, why 1080p takes longer than 360p, and what you can do when the server is blocked.',
      h1: 'Saving YouTube videos, and what to do when it fails',
      lead: 'Paste a YouTube link to get an MP4 or MP3. It does not always work, because YouTube often blocks cloud servers. When that happens the page says so.',
      sections: [
        { h: 'Copy the link', steps: ['Press Share under the video and copy the link.', 'Paste it into TubeFetch and the search starts by itself.', 'Press Save video or Save sound only.'], p: ['Addresses from youtube.com/watch, youtu.be, Shorts and live replays all work. If the address includes a playlist, you get only the video that was open.'] },
        { h: 'Why high resolutions take longer', p: ['YouTube stores most resolutions as separate picture and sound. Usually only 360p comes as a single file. When you pick 1080p, the server fetches the two parts and joins them. The quality does not change, it only takes a little longer.'] },
        { h: 'When the server is blocked', p: ['YouTube asks for a login when a request comes from a data center instead of a home or an office. TubeFetch runs in a data center, so it runs into this. It is not a problem with your link or your device, and it sometimes clears up by itself.'] },
        { h: 'If the video is yours', p: ['Open the Content list in YouTube Studio, open the menu next to the video and choose Download. To export many videos at once, select YouTube in Google Takeout.'] }
      ]
    },
    'mp3-m4a': {
      name: 'MP3 and M4A', teaser: 'Why an MP3 twice the size does not sound better',
      title: 'MP3 vs M4A: Which to Pick for the Sound of a Video | TubeFetch',
      description: 'MP3 at 320 kbps or M4A for saving the sound of a video, compared by file size, quality and compatibility with real numbers.',
      h1: 'MP3 or M4A for the sound of a video?',
      lead: 'Pick M4A unless you have a reason not to. It moves the sound over without compressing it again, so the file is less than half the size and nothing is lost. Pick MP3 only for devices that read nothing else.',
      sections: [
        { h: 'In numbers', table: { head: ['', 'MP3 320 kbps', 'M4A (AAC)'], rows: [['Size of 10 min 35 s', `${S.mp3} MB`, `${S.m4a} MB`], ['Compressed again', 'Yes, once more', 'No'], ['Plays on', 'Nearly every device', 'Most current devices']] }, p: ['Video sites usually store sound as AAC at around 128 kbps. M4A only changes the box that sound comes in. MP3 unpacks the sound and compresses it again in a different way.'] },
        { h: 'Why 320 kbps does not sound better', p: ['Bitrate is the size of the container. Pour 128 kbps of sound into a 320 kbps container and the missing parts do not come back. The file gets bigger, and compressing it again loses a tiny bit more.', 'M4A is not lossless either. It means you get the sound exactly as the video site has it, not the original recording.'] },
        { h: 'When MP3 is the right choice', p: ['Older car stereos, speakers with a USB port and some language-learning players only read MP3. For those, pick MP3.'] }
      ]
    }
  }
};
