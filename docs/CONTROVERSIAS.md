# Controversias por resolver (para revisar con Mario en la siguiente iteración)

Cosas que quedaron con duda o que hay que decidir. Mario las revisa y se resuelven en la siguiente versión.

## 1. ¿Cómo sabe el sistema que una tarjeta ya está "finalizada"? (17 dic 2026)
- Hoy una tarjeta cuenta como terminada solo si está en una **columna marcada como terminada** (menú ⋮ de la columna → «Marcar terminada»). En este momento están marcadas «Listo para Producción» y «Aprobación Final»; **«Finalizado» NO está marcada**, por eso sus tarjetas siguen apareciendo como atrasadas si pasó su fecha.
- Pregunta de fondo de Mario: si se añaden más columnas, ¿cómo se sabe qué está finalizado y qué no? Opciones a decidir:
  1. Seguir con «Marcar terminada» por columna (ya existe; basta marcar «Finalizado»).
  2. Un botón/casilla «Terminada» en cada tarjeta, independiente de la columna.
  3. Ambas: la tarjeta cuenta como terminada si su columna lo es o si ella se marcó.

## 2. Orden de las tarjetas en el tablero (17 dic 2026)
- Ahora el tablero se ordena por defecto por fecha de entrega (la más próxima arriba; sin fecha al final). Con ese orden, arrastrar una tarjeta dentro de su columna no cambia su lugar; para acomodar a mano se elige «Orden manual» en el menú «Ordenar por».
- A decidir: ¿mantener ese comportamiento o que el orden manual sea el predeterminado?

## 3. Asignaciones en el Dashboard (17 dic 2026)
- «Mis asignaciones» ahora muestra todas las tarjetas asignadas: primero las pendientes y después las ya terminadas (atenuadas, con ✓). El contador es «pendientes/total».
- Antes solo mostraba las pendientes, por eso decía 1 cuando en el tablero había 4 (las otras 3 estaban en «Listo para Producción», que cuenta como terminada).
- A decidir: ¿las terminadas deben mostrarse siempre, ocultarse con un interruptor o quedar como están?

## 4. Móvil: deslizamiento del tablero (17 dic 2026)
- Se implementó: mantener presionada una tarjeta ~0.35 s para moverla; al acercarla al borde izquierdo/derecho salta a la columna anterior/siguiente; el deslizamiento avanza una columna por vez; la barra de columnas de arriba se desliza libremente.
- Pendiente de probar en un celular real y ajustar tiempos (retardo de 0.35 s, zona de borde de 56 px, salto cada 0.9 s).
