import { SAMPLE as S } from '../config.mjs';

export default {
  home: {
    title: 'Descargar vídeos en MP4 o MP3 desde un enlace | TubeFetch',
    description: 'Pega un enlace de TikTok, Instagram Reels o YouTube y guárdalo como vídeo MP4 o audio MP3. Funciona en el navegador, sin instalar nada y sin registro.',
    h1: ['Pega el enlace', 'y guarda el vídeo'],
    sub: 'Guarda enlaces de TikTok, Instagram Reels y YouTube como vídeo MP4 o audio MP3. Sin instalar nada y sin crear una cuenta.'
  },
  ui: {
    skip: 'Ir al contenido', menu: 'Menú', language: 'Idioma', theme: 'Cambiar entre claro y oscuro',
    nav: { how: 'Cómo funciona', formats: 'Formatos', faq: 'Preguntas' },
    otherLang: 'Esta página está disponible en español', otherLangGo: 'Ver en español', close: 'Cerrar',
    inputLabel: 'Enlace del vídeo', placeholder: 'Pega el enlace del vídeo', paste: 'Pegar enlace', clear: 'Borrar', submit: 'Buscar vídeo',
    siteHelp: 'Cómo copiarlo', siteBlocked: 'No disponible',
    sites: { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube' },
    inApp: 'Si abres esta página dentro de otra aplicación, puede que el archivo no se guarde. Ábrela en Chrome o Safari.',
    scene: { label: 'Vídeo de portada', play: 'Reproducir', pause: 'Pausar', time: 'Tiempo' },
    alt: 'Un bloque formado por fotogramas apilados en orden. Los colores del prado, los árboles y el cielo recorren sus lados en franjas.'
  },
  app: {
    loading: 'Buscando el vídeo', usual: 'Suele tardar entre 10 y 20 segundos.', waking: 'Estamos despertando el servidor. Puede tardar cerca de un minuto.',
    getVideo: 'Guardar vídeo', getAudio: 'Guardar solo el sonido', more: 'Otras calidades y formatos',
    get: 'Descargar', views: '{n} visualizaciones', approx: 'unos {size}', unit: '{n} MB', unitGb: '{n} GB',
    untitled: 'Vídeo sin título',
    row: { original: 'MP4 original', h264: 'Se abre en casi cualquier dispositivo', newer: 'Vídeo {codec}, puede no abrirse en algunos dispositivos', video: 'Imagen y sonido', mp3: 'Convertido a 320 kbps, suena en todas partes', m4a: 'Sonido original, más pequeño que el MP3', tooLarge: 'Supera el límite de 500 MB' },
    job: { queued: 'Esperando turno', working: 'Descargando en el servidor', converting: 'Preparando el archivo', ready: 'La descarga ha empezado', readyHint: 'Mira la carpeta de descargas. Si no ha empezado, pulsa otra vez.', readyIos: 'Se guarda en Descargas, en la aplicación Archivos. Para pasarlo a Fotos, abre el archivo, pulsa Compartir y elige Guardar vídeo.', again: 'Guardar archivo', cancel: 'Cancelar', close: 'Cerrar', left: 'quedan {n} s', leftMin: 'quedan {n} min' },
    ad: { title: 'Anuncio', wait: 'Empieza en {n} s', skip: 'Empezar ya', cancel: 'Cancelar' },
    history: { title: 'Vídeos recientes', clear: 'Vaciar' },
    retry: 'Reintentar',
    errors: {
      empty: ['Falta el enlace', 'Copia la dirección de un vídeo y pégala aquí.'],
      invalid_url: ['Eso no es un enlace de vídeo', 'Pega una dirección que empiece por https://.'],
      blocked: ['El sitio está bloqueando nuestro servidor', 'Tu enlace está bien. YouTube rechaza a menudo las peticiones de servidores en la nube. A veces se resuelve solo, así que prueba más tarde.'],
      restricted: ['Este vídeo requiere iniciar sesión', 'Los vídeos privados o con restricción de edad no se pueden guardar.'],
      not_found: ['No encontramos el vídeo', 'Puede que lo hayan borrado o que la dirección haya cambiado.'],
      no_media: ['No hay ningún vídeo en esta dirección', 'Usa la dirección de la página donde se reproduce el vídeo.'],
      unsupported: ['Este sitio todavía no es compatible', 'Prueba con un enlace de TikTok, Instagram o YouTube.'],
      too_long: ['El vídeo dura más de 3 horas', 'Supera lo que el servidor puede procesar.'],
      too_large: ['El archivo supera 500 MB', 'Elige una resolución más baja.'],
      too_many: ['Ya hay dos archivos en marcha', 'Vuelve a intentarlo cuando termine uno.'],
      rate_limited: ['Demasiadas peticiones', 'Espera un minuto y vuelve a intentarlo.'],
      quota: ['Se ha alcanzado el límite de descargas de hoy', 'El servicio es gratuito y hay un tope diario de datos. Vuelve a abrirse en menos de 24 horas.'],
      busy: ['El servidor está ocupado', 'Vuelve a intentarlo en un momento.'],
      gone: ['El archivo ya se ha borrado', 'Los archivos se guardan 10 minutos. Pulsa otra vez el botón de guardar.'],
      offline: ['No se puede conectar con el servidor', 'Revisa tu conexión y vuelve a intentarlo.'],
      failed: ['No se pudo obtener el vídeo', 'Si sigue fallando, prueba con otra resolución o con otro vídeo.']
    }
  },
  how: {
    title: 'Cómo funciona',
    steps: [
      ['Copia el enlace', 'Pulsa el botón de compartir del vídeo, en la aplicación o en la web, y copia el enlace.'],
      ['Pégalo', 'Pégalo al principio de esta página y la búsqueda empieza sola. También puedes copiar el enlace y pulsar Pegar enlace.'],
      ['Guárdalo', 'Pulsa Guardar vídeo o Guardar solo el sonido. Para elegir la calidad, abre la lista de abajo.']
    ],
    guidesTitle: 'Dónde está el enlace en cada sitio'
  },
  formats: {
    title: 'Qué formato elegir',
    caption: 'Un vídeo de 10 min 35 s guardado de cuatro formas',
    head: ['Formato', 'Contiene', 'Tamaño', 'Para qué'],
    rows: [
      ['MP4 1080p', 'Imagen, sonido', `${S.v1080} MB`, 'Verlo en una pantalla grande'],
      ['MP4 720p', 'Imagen, sonido', `${S.v720} MB`, 'Llevarlo en el móvil'],
      ['MP3 320 kbps', 'Sonido', `${S.mp3} MB`, 'Radios de coche y reproductores que solo leen MP3'],
      ['M4A', 'Sonido', `${S.m4a} MB`, 'Casi todo lo demás']
    ],
    note: 'El MP3 ocupa más del doble que el M4A, pero no suena mejor. El sonido de un vídeo en internet suele ser AAC de unos 128 kbps, y convertirlo a MP3 no recupera lo que ya se perdió.',
    source: 'Vídeo oficial de Big Buck Bunny en YouTube, medido en diciembre de 2026'
  },
  faq: {
    title: 'Preguntas',
    items: [
      ['¿Con qué sitios funciona?', 'Con TikTok, con los Reels y las publicaciones de Instagram y con YouTube. YouTube bloquea a menudo las peticiones de servidores en la nube, así que no siempre funciona. Cuando está bloqueado, la página te lo dice.'],
      ['¿Puedo descargar en 1080p o 4K?', 'Hasta la resolución con la que se subió el vídeo. Si el original es 720p, no hay nada mejor que 720p. Los límites son 4K (2160p), 3 horas de vídeo y 500 MB por archivo.'],
      ['¿Hay que instalar algo o registrarse?', 'No. Funciona en el navegador del ordenador y del móvil, y es gratis. Los anuncios de la página pagan el servidor.'],
      ['¿Dónde se guarda el archivo?', 'En el ordenador y en Android, en la carpeta de descargas del navegador. En el iPhone, en Descargas dentro de la aplicación Archivos. Desde ahí, pulsa Compartir y Guardar vídeo para pasarlo a Fotos.'],
      ['¿Guardáis algún registro?', 'Los archivos se borran en menos de 10 minutos. La lista de vídeos recientes se guarda solo en tu navegador. Los enlaces que pides pueden aparecer en los registros del servidor que usamos para encontrar errores.'],
      ['¿Y los derechos de autor?', 'Guarda solo vídeos que tengas derecho a guardar, como los tuyos, los que tienen licencia Creative Commons o los que su autor permite descargar. Las normas sobre la copia privada cambian según el país, y muchos sitios prohíben la descarga en sus condiciones. Volver a publicar o vender el vídeo de otra persona vulnera sus derechos.']
    ]
  },
  footer: {
    line: 'Una herramienta web para guardar vídeo y sonido desde un enlace',
    clip: 'El vídeo de la página principal es un fragmento de {link}. © 2008 Blender Foundation, {license}',
    ads: 'Este sitio muestra anuncios de terceros.'
  },
  guide: { home: 'Inicio', label: 'Guías', updated: 'Comprobado el {date}', try: 'Pegar un enlace', more: 'Más guías' },
  notFound: { title: 'Página no encontrada', text: 'La dirección ha cambiado o está mal escrita.', go: 'Ir a la página principal' },
  guides: {
    tiktok: {
      name: 'TikTok', teaser: 'Cómo copiar el enlace y en qué fijarte al elegir la resolución',
      title: 'Cómo guardar vídeos de TikTok en MP4 o MP3 | TubeFetch',
      description: 'Dónde copiar el enlace de TikTok en la aplicación y en la web, en qué se diferencia el 1080p de la versión H.264 y cómo guardar solo el sonido en MP3.',
      h1: 'Cómo guardar un vídeo de TikTok como archivo',
      lead: 'Copia el enlace desde el botón de compartir de TikTok y pégalo en TubeFetch para obtener un MP4 o un MP3. Si el vídeo es público, no hace falta iniciar sesión.',
      sections: [
        { h: 'Copia el enlace', steps: ['Abre el vídeo en la aplicación de TikTok y pulsa la flecha (Compartir) abajo a la derecha.', 'Pulsa Copiar enlace. En el ordenador puedes copiar la dirección de la barra del navegador.', 'Pégalo en TubeFetch y la búsqueda empieza sola.'], p: ['Las direcciones cortas que empiezan por vm.tiktok.com o vt.tiktok.com también sirven.'] },
        { h: 'Qué resolución elegir', p: ['Las resoluciones altas de TikTok a veces solo existen en vídeo HEVC. Los iPhone y los Android recientes lo reproducen, pero el reproductor de Windows puede pedir un códec adicional.', 'Si necesitas un archivo que se abra en cualquier parte, elige la resolución que indica H.264. El número es menor, pero basta para la pantalla del móvil.', 'El archivo no lleva el logotipo de TikTok que añade la aplicación al guardar. Aun así, necesitas permiso para volver a publicar el vídeo de otra persona.'] },
        { h: 'Solo el sonido', p: ['Elige MP3 o M4A para extraer exactamente lo que se oye en el vídeo, también las voces y no solo la música de fondo.'] },
        { h: 'Cuando no funciona', p: ['No se pueden guardar vídeos de cuentas privadas, con restricción de edad o ya borrados. Si el enlace te pide iniciar sesión al abrirlo, TubeFetch tampoco podrá abrirlo.'] }
      ]
    },
    instagram: {
      name: 'Instagram Reels', teaser: 'Por qué funcionan los Reels públicos y qué no se puede guardar',
      title: 'Cómo guardar Reels de Instagram en MP4 desde un enlace | TubeFetch',
      description: 'Cómo copiar el enlace de un Reel o de una publicación con vídeo de Instagram y guardarlo en MP4, y por qué no funcionan las cuentas privadas ni las historias.',
      h1: 'Cómo guardar un Reel de Instagram como archivo',
      lead: 'Copia el enlace desde el menú de compartir del Reel y pégalo en TubeFetch para obtener un MP4. La publicación tiene que ser pública, es decir, visible sin iniciar sesión.',
      sections: [
        { h: 'Copia el enlace', steps: ['Pulsa el avión de papel (Compartir) en el Reel o la publicación.', 'Pulsa Copiar enlace. En el ordenador, abre la publicación y copia la dirección de la barra del navegador.', 'Pégalo en TubeFetch y la búsqueda empieza sola.'], p: ['La dirección debe empezar por instagram.com/reel/ o instagram.com/p/. Si la publicación tiene varios vídeos, se guarda el primero.'] },
        { h: 'Qué no se puede guardar', p: ['Las publicaciones de cuentas privadas y las historias solo las ve quien ha iniciado sesión, así que no se pueden guardar. TubeFetch nunca te pide una cuenta de Instagram. Desconfía de los sitios parecidos que quieren tu contraseña.', 'Instagram también bloquea durante un rato cuando recibe muchas peticiones seguidas. Si una publicación pública dice que requiere iniciar sesión, prueba otra vez en unos minutos.'] },
        { h: 'Si el Reel es tuyo, usa la aplicación', p: ['Es más rápido guardar tus propios Reels desde el menú de la aplicación de Instagram. La música que añadiste al publicar puede desaparecer por motivos de licencia.'] }
      ]
    },
    youtube: {
      name: 'YouTube', teaser: 'Por qué tardan más las resoluciones altas y qué hacer si está bloqueado',
      title: 'Cómo guardar vídeos de YouTube en MP4 o MP3 y por qué falla | TubeFetch',
      description: 'Cómo guardar un enlace de YouTube en MP4 o MP3, por qué el 1080p tarda más que el 360p y qué puedes hacer cuando el servidor está bloqueado.',
      h1: 'Guardar vídeos de YouTube y qué hacer cuando falla',
      lead: 'Pega un enlace de YouTube para obtener un MP4 o un MP3. No siempre funciona, porque YouTube bloquea a menudo los servidores en la nube. Cuando ocurre, la página lo indica.',
      sections: [
        { h: 'Copia el enlace', steps: ['Pulsa Compartir debajo del vídeo y copia el enlace.', 'Pégalo en TubeFetch y la búsqueda empieza sola.', 'Pulsa Guardar vídeo o Guardar solo el sonido.'], p: ['Sirven las direcciones de youtube.com/watch, youtu.be, Shorts y directos ya emitidos. Si la dirección incluye una lista de reproducción, se guarda solo el vídeo que estaba abierto.'] },
        { h: 'Por qué tardan más las resoluciones altas', p: ['YouTube guarda la mayoría de las resoluciones con la imagen y el sonido por separado. Normalmente solo el 360p viene en un único archivo. Si eliges 1080p, el servidor obtiene las dos partes y las une. La calidad no cambia, solo tarda un poco más.'] },
        { h: 'Cuando el servidor está bloqueado', p: ['YouTube pide iniciar sesión cuando la petición viene de un centro de datos y no de una casa o una oficina. TubeFetch funciona en un centro de datos, y por eso le ocurre. No es un problema de tu enlace ni de tu dispositivo, y a veces se resuelve solo.'] },
        { h: 'Si el vídeo es tuyo', p: ['Abre la lista Contenido en YouTube Studio, abre el menú junto al vídeo y elige Descargar. Para exportar muchos vídeos a la vez, selecciona YouTube en Google Takeout.'] }
      ]
    },
    'mp3-m4a': {
      name: 'MP3 y M4A', teaser: 'Por qué un MP3 el doble de grande no suena mejor',
      title: 'MP3 o M4A: cuál elegir para el sonido de un vídeo | TubeFetch',
      description: 'MP3 a 320 kbps o M4A para guardar el sonido de un vídeo, comparados por tamaño, calidad y compatibilidad con cifras reales.',
      h1: '¿MP3 o M4A para el sonido de un vídeo?',
      lead: 'Elige M4A salvo que tengas un motivo para no hacerlo. Traslada el sonido sin volver a comprimirlo, así que el archivo ocupa menos de la mitad y no se pierde nada. Elige MP3 solo si tu dispositivo no lee otra cosa.',
      sections: [
        { h: 'En cifras', table: { head: ['', 'MP3 320 kbps', 'M4A (AAC)'], rows: [['Tamaño de 10 min 35 s', `${S.mp3} MB`, `${S.m4a} MB`], ['Se comprime otra vez', 'Sí, una vez más', 'No'], ['Dónde suena', 'En casi cualquier dispositivo', 'En la mayoría de los actuales']] }, p: ['Los sitios de vídeo suelen guardar el sonido en AAC de unos 128 kbps. El M4A solo cambia la caja que lo contiene. El MP3 descomprime el sonido y lo vuelve a comprimir de otra manera.'] },
        { h: 'Por qué 320 kbps no suena mejor', p: ['La tasa de bits es el tamaño del recipiente. Si pasas un sonido de 128 kbps a un recipiente de 320 kbps, lo que faltaba no vuelve. El archivo crece y, al comprimirlo otra vez, se pierde un poco más.', 'El M4A tampoco es un formato sin pérdida. Significa que obtienes el sonido tal como está en el sitio de vídeo, no la grabación original.'] },
        { h: 'Cuándo conviene el MP3', p: ['Algunas radios de coche antiguas, altavoces con USB y reproductores para estudiar idiomas solo leen MP3. Para ellos, el MP3 es la elección correcta.'] }
      ]
    }
  }
};
