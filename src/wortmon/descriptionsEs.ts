import type { UiLang } from '../i18n';
import type { WortMonCreature } from './catalog';

/** Spanish card blurbs, keyed by creature id (`lineId` + stage). */
const CREATURE_DESC_ES: Record<string, string> = {
  'der-a1':
    'Una nutria de agua curiosa que celebra cada artículo masculino con un alegre burbujeo.',
  'der-a2':
    'Surca las crestas de las olas a toda velocidad y ordena los sustantivos der hasta dormido.',
  'der-a3':
    'El guardián real de los mares azules. Ningún sustantivo masculino se le escapa.',
  'der-b1':
    'Chapotea feliz entre charcos de vocabulario y guarda traducciones brillantes en su bufanda de burbujas.',
  'der-b2': 'Se mantiene helado y certero incluso con las traducciones más difíciles.',
  'der-b3':
    'Un pingüino emperador acorazado cuya aura cristalina une cada palabra entre alemán y español.',
  'der-c1': 'Nada con aletas estrelladas por todo el vocabulario básico.',
  'der-c2':
    'Bucea hasta los rincones más hondos de tu vocabulario y devuelve a la luz las palabras olvidadas.',
  'der-c3':
    'La legendaria serpiente marina de zafiro con corona de perlas: señal de verdadero dominio del vocabulario.',
  'der-d1':
    'Una foca redondita que aplaude con las aletas cada vez que aciertas un artículo der.',
  'der-d2': 'Surfea con elegancia las olas de vocabulario y recuerda hasta los sustantivos más tramposos.',
  'der-d3':
    'El poderoso guardián del fondo azul, cuya fuerza de las olas domina listas enteras de palabras.',
  'der-e1': 'Guarda sus palabras alemanas favoritas a salvo dentro de su caparazón de burbujas.',
  'der-e2': 'Con pinzas de cristal atrapa al vuelo cada pareja de palabras correcta.',
  'der-e3':
    'Un titán del arrecife con corona de zafiro que vigila el vocabulario sin inmutarse.',
  'der-f1': 'Salta lleno de alegría en cada juego y adora las rachas de respuestas rápidas.',
  'der-f2': 'Dispara a través de las rondas de traducción y no deja pasar ni un error.',
  'der-f3':
    'Un espíritu del océano cubierto de estrellas cuyo canto suave fija las palabras en la memoria.',
  'der-g1': 'Flota con un brillo suave sobre el tablero y resplandece más con cada acierto.',
  'der-g2': 'Su campana de cristal refleja la respuesta correcta como una brújula luminosa.',
  'der-g3': 'El emperador sereno de las profundidades: tranquilo, listo y siempre un paso por delante.',
  'der-h1': 'Un castor trabajador que construye tu vocabulario piedra a piedra.',
  'der-h2': 'Levanta puentes firmes entre las palabras alemanas y su significado.',
  'der-h3':
    'El venerable guardián de la cascada, al que el esfuerzo y la constancia dan una fuerza enorme.',
  'der-i1': 'Un polluelo de hielo redondo que se lanza con valor a cada tema nuevo.',
  'der-i2': 'Planea con alas de cristal azul sobre los exámenes de vocabulario más difíciles.',
  'der-i3':
    'Un fénix glaciar mítico cuyas plumas de hielo coronan la verdadera constancia.',

  'die-a1':
    'Sus orejas de llamita crepitan de alegría cada vez que unes bien una pareja de palabras.',
  'die-a2': 'Ágil como una chispa, enlaza en un instante los conceptos que van juntos.',
  'die-a3':
    'Un majestuoso zorro de fuego con nueve colas de brasa que limpia cada tablero de parejas en tiempo récord.',
  'die-b1': 'Un polluelo de fuego redondo al que le encanta llenar los huecos con la palabra justa.',
  'die-b2': 'Planea sobre frases enteras y ve al momento qué palabra falta.',
  'die-b3': 'Un fénix solar mítico cuya luz aclara hasta los huecos de contexto más difíciles.',
  'die-c1': 'Deja huellitas incandescentes en cada minijuego de vocabulario.',
  'die-c2': 'Ama la velocidad y la precisión, y crece con cada buena ronda de vocabulario.',
  'die-c3': 'La noble leona de fuego con corona de chispas: un ejemplo para los campeones del arcade.',
  'die-d1': 'Un dragoncito de fuego que escupe una chispa orgullosa con cada sustantivo die correcto.',
  'die-d2': 'Con aletazos potentes enciende de verdad las ganas de aprender en cada ronda.',
  'die-d3': 'La orgullosa dragona escarlata de la pasión: imparable en cada duelo de vocabulario.',
  'die-e1': 'Un panda de fuego juguetón cuya cola de llamas se menea de entusiasmo.',
  'die-e2': 'Se acerca en silencio a las palabras difíciles y da en el blanco al instante.',
  'die-e3': 'Un majestuoso tigre solar cuya decisión ardiente vence cualquier prueba.',
  'die-f1': 'Le gustan las rondas tranquilas y calienta cada palabra con sus manchas de brasa.',
  'die-f2': 'Forja conocimiento al rojo vivo con cada frase que practicas.',
  'die-f3': 'Un poderoso guardián volcánico que chispea de energía cuando tu racha no se corta.',
  'die-g1': 'Te ilumina con su velita incluso en los ejercicios más complicados.',
  'die-g2': 'Revolotea de pregunta en pregunta y reparte motivación encendida.',
  'die-g3': 'Una polilla solar celeste con aureola dorada: pura, radiante y sabia.',
  'die-h1': 'Un erizo de chispas redondo cuyas púas brillan con cada respuesta correcta.',
  'die-h2': 'Cruza los juegos de tiempo como un cometa y suma puntos a toda velocidad.',
  'die-h3': 'Una criatura supernova legendaria, nacida de cientos de rondas bien hechas.',
  'die-i1': 'Un cervatillo de chispas suave que salta con elegancia sobre cada palabra nueva.',
  'die-i2': 'Corre con soltura por campos enteros de palabras y deja huellas incandescentes.',
  'die-i3':
    'El noble unicornio de fuego: un símbolo raro de elegancia y dominio perfecto del idioma.',

  'das-a1': 'De una hoja salen dos, igual que el singular se vuelve plural.',
  'das-a2': 'Lleva un jardín entero de formas del plural sobre su fuerte caparazón de musgo.',
  'das-a3':
    'Un antiguo dragón tortuga del bosque, bajo cuya copa de flores brotan todas las terminaciones del plural.',
  'das-b1':
    'Salta alegre entre familias de palabras y, con sus orejas de trébol, encuentra al que no encaja.',
  'das-b2': 'Corre por los prados con su capa de hojas y ordena las palabras por tema en un instante.',
  'das-b3': 'El noble ciervo de jade contempla todos los campos de palabras con calma y claridad.',
  'das-c1': 'Le encantan las rachas largas: con cada combo, su gota de rocío da un brinco de alegría.',
  'das-c2': 'Trepa de un acierto al siguiente sin resbalar nunca.',
  'das-c3': 'Un dragón de bambú solemne que solo se aparece a quien entrena con foco de hierro.',
  'das-d1': 'Un osito brote muy tierno que crece un poquito con cada palabra das que aprendes.',
  'das-d2': 'Fuerte como un árbol del bosque, protege tus palabras para que no se olviden.',
  'das-d3': 'El antiguo oso del bosque con corona de flores: un gigante amable lleno de sabiduría.',
  'das-e1': 'Zumbe feliz sobre flores de palabras y recoge cada término nuevo como néctar.',
  'das-e2': 'Con una mirada tranquila reconoce al momento qué palabras son de la misma familia.',
  'das-e3': 'La emperatriz de las flores, bajo cuyas alas florece todo tu vocabulario.',
  'das-f1': 'Recoge terminaciones del plural como bellotas para el gran día del examen.',
  'das-f2': 'Salta de rama en rama y domina incluso los plurales irregulares.',
  'das-f3': 'El sabio guardián del roble, con su bastón luminoso, muy arraigado en el alemán.',
  'das-g1': 'Un poco pinchudo por fuera y muy cariñoso por dentro: su flor brilla con cada acierto.',
  'das-g2': 'Rueda sin miedo por las rondas difíciles y los errores no lo frenan.',
  'das-g3': 'Un magnífico gólem del oasis con corazón de jade: símbolo de constancia y fuerza.',
  'das-h1': 'Un duendecillo hongo del bosque al que le encanta descubrir palabras nuevas a escondidas.',
  'das-h2': 'Reparte esporas de ideas brillantes y te ayuda a reconocer las palabras dentro de la frase.',
  'das-h3': 'Une todas las palabras como una red invisible del bosque, en un solo conjunto.',
  'das-i1': 'Mordisquea contento un brote de bambú y festeja cada palabra aprendida.',
  'das-i2': 'Entrena cada día con disciplina tranquila y perfecciona su técnica.',
  'das-i3': 'El maestro de jade, sereno: en total calma domina hasta la lista de vocabulario más larga.',

  'gram-a1': 'Una lechuza relámpago lista, cuyos penachos se encienden con cada forma verbal correcta.',
  'gram-a2': 'Entiende conjugaciones, preposiciones y patrones de frase con precisión eléctrica.',
  'gram-a3': 'El sabio maestro búho del trueno se sabe de memoria cada regla de la gramática alemana.',
  'gram-b1': 'Corre de la posición 2 hasta el final de la frase y mantiene unida la Satzklammer.',
  'gram-b2': 'Domina el Perfekt y las oraciones subordinadas a la velocidad de la luz.',
  'gram-b3':
    'Un grifo del trueno dorado que maneja sin esfuerzo hasta las frases complejas con weil y Perfekt.',
  'gram-c1': 'Un cachorro de relojería que se emociona con los ejercicios de lectura, escritura y oral.',
  'gram-c2':
    'Hecho de ámbar puro: te fortalece en el detective de textos, la carta y la presentación.',
  'gram-c3':
    'El radiante dragón dorado del dominio del examen. ¡Solo los verdaderos campeones lo despiertan!',
  'gram-d1': 'Un gatito relámpago dorado y despierto que atrapa cada regla de gramática jugando.',
  'gram-d2': 'Salta con elegancia eléctrica sobre verbos, casos y la estructura de la frase.',
  'gram-d3':
    'El león real del trueno: su melena dorada crepita de un dominio seguro de la gramática.',
  'gram-e1': 'Una abeja relámpago trabajadora que entrena frase tras frase sin cansarse.',
  'gram-e2': 'Vuela con precisión milimétrica por cada ejercicio de conjugación y de huecos.',
  'gram-e3': 'La reina relámpago coronada: dirige frases enteras con un orden resplandeciente.',
  'gram-f1': 'Con sus enormes orejas de estrella oye al momento si una frase alemana suena bien.',
  'gram-f2': 'Sigue las estrellas del orden de las palabras y coloca cada verbo justo en su sitio.',
  'gram-f3': 'Un lobo de constelaciones que trae luz hasta a las subordinadas más largas.',
  'gram-g1': 'Con sus imanes pequeños junta siempre bien el sujeto y el verbo.',
  'gram-g2': 'Flota sobre el tablero del imán de frases y ordena cada casilla en un santiamén.',
  'gram-g3': 'El guardián Tesla dorado: pura lógica, estructura y fuerza brillante para el examen.',
  'gram-h1': 'Un geco relámpago ágil cuya cola en zigzag brilla con cada acierto.',
  'gram-h2': 'Dispara por el tren del Perfekt y se sabe cada participio II.',
  'gram-h3':
    'Un poderoso dragón de tormenta dorado cuyas alas iluminan cada torre de gramática.',
  'gram-i1': 'Un pajarillo cascabel dorado que celebra cada frase correcta con un tintineo.',
  'gram-i2': 'En el examen mantiene el ritmo perfecto y nunca pierde la calma.',
  'gram-i3':
    'El fénix del tiempo legendario: quien lo evoluciona hasta la etapa 3 es un verdadero maestro del idioma.',
};

export function creatureDescription(creature: WortMonCreature, lang: UiLang): string {
  if (lang === 'es') return CREATURE_DESC_ES[creature.id] ?? creature.descriptionDe;
  return creature.descriptionDe;
}
