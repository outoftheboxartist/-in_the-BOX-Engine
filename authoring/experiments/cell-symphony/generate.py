from pathlib import Path
import math, random, json
p=Path(__file__).parent
W,H=1000,1250
random.seed(12)
parts=[]
regions=[]
def put(s):parts.append(s)
def path(d,fill='none',stroke=None,sw=1,extra=''):
    put(f'<path d="{d}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"' if stroke else '')+f' {extra}/>')
def ellipse(cx,cy,rx,ry,fill,stroke=None,sw=1,extra=''):
    put(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}"'+(f' stroke="{stroke}" stroke-width="{sw}"' if stroke else '')+f' {extra}/>')
def rg(id,name,d,axis,pitch,frames,motion,fill,stroke=None,sw=2):
    regions.append(dict(id=id,name=name,path=d,revealDirection=axis,slitAngle=(axis+90)%180,slitPitchMm=pitch,frameCount=frames,windowWidthMm=round(pitch/frames*.8,4),motion=motion,color=fill))
    path(d,fill,stroke,sw,f'id="{id}"')
def ep(cx,cy,rx,ry):
    return f'M {cx-rx} {cy} A {rx} {ry} 0 1 0 {cx+rx} {cy} A {rx} {ry} 0 1 0 {cx-rx} {cy} Z'
put('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1250" viewBox="0 0 1000 1250">')
put('''<defs>
  <radialGradient id="space"><stop stop-color="#061522"/><stop offset="0.7" stop-color="#03080f"/><stop offset="1" stop-color="#000103"/></radialGradient>
  <radialGradient id="nucleus" cx=".3" cy=".2" r=".95"><stop stop-color="#ffd563"/><stop offset=".56" stop-color="#fb672d"/><stop offset="1" stop-color="#b10c57"/></radialGradient>
  <linearGradient id="membrane" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#15587a"/><stop offset=".47" stop-color="#3255d5"/><stop offset=".72" stop-color="#9d49dd"/><stop offset="1" stop-color="#153d59"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#ffe784"/><stop offset=".42" stop-color="#ffbb32"/><stop offset="1" stop-color="#f05254"/></linearGradient>
  <linearGradient id="cyan" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="#b3ffe3"/><stop offset=".48" stop-color="#23e5de"/><stop offset="1" stop-color="#2469dc"/></linearGradient>
  <linearGradient id="magenta" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff98bf"/><stop offset=".36" stop-color="#ff4b9a"/><stop offset="1" stop-color="#962a96"/></linearGradient>
  <linearGradient id="green" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e2ff7e"/><stop offset=".52" stop-color="#71e67e"/><stop offset="1" stop-color="#157a7b"/></linearGradient>
  <filter id="halo" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
</defs>''')
put('<rect width="1000" height="1250" fill="url(#space)"/>')
# membrane fluid boundary — edge rather than perfect circle
cell='M 220 75 C 444 15 584 92 751 122 C 891 146 952 277 930 463 C 961 633 908 758 900 882 C 871 1071 727 1161 553 1206 C 329 1244 151 1150 85 940 C 35 770 53 623 63 457 C 73 261 52 120 220 75 Z'
path(cell,'#061019','#13374a',2)
path(cell,'none','url(#membrane)',14,'opacity=".25" filter="url(#halo)"')
path(cell,'none','url(#membrane)',3,'opacity=".8"')
path('M 111 342 C 104 187 175 118 298 101 M 673 132 C 829 143 905 250 909 402 M 898 802 C 894 1011 727 1120 582 1174 M 105 848 C 133 1033 215 1138 368 1157','none','#30e1da',4,'opacity=".62"')
# broad web ribbons in secondary spaces; subordinate saturation
for d,c,w in [
 ('M 140 466 C 215 408 345 410 428 457 S 591 529 687 436','#1b617a',10),
 ('M 181 995 C 308 929 408 714 498 737 S 686 889 865 778','#504077',9),
 ('M 754 182 C 654 290 655 366 743 469 S 848 635 756 736','#294769',8),
 ('M 118 609 C 202 667 298 640 339 586 S 410 491 521 490','#285b72',5),
 ('M 494 1070 C 571 943 697 906 732 820 S 640 689 597 671','#4c397a',6),
 ('M 160 239 C 122 368 199 538 170 688 S 180 911 264 1014','#22415e',6),
 ('M 802 363 C 792 494 674 566 642 683 S 680 1051 811 1053','#21566c',4)]:
    path(d,'none',c,w,'opacity=".72"')
# Main nucleus body, inner envelope with orange nucleolus
nu='M 172 178 C 228 119 374 115 444 187 C 519 264 482 371 408 414 C 318 469 190 427 138 348 C 91 276 114 213 172 178 Z'
rg('nucleus-shell','Nuclear envelope',nu,32,4.5,4,'slow pulse / breathing', '#266fc4','#7ceaf9',3)
path('M 157 248 C 168 205 199 178 250 168 C 317 153 374 167 414 205 C 456 246 449 294 423 328 C 389 371 339 386 278 376 C 216 369 148 315 157 248 Z','#0c467d','#5ea9f8',3)
path('M 170 321 C 198 372 288 410 353 386 C 413 364 445 333 454 286','none','#20c1c3',18)
path('M 163 250 C 182 196 262 175 327 184 C 370 190 406 210 425 243','none','#5c9af3',12)
nu2='M 225 216 C 282 187 354 194 388 224 C 420 253 414 305 381 332 C 342 365 272 346 230 315 C 191 285 188 239 225 216 Z'
rg('nucleolus','Nucleolus',nu2,0,5.2,4,'expansion / contraction', 'url(#nucleus)','#ffc66a',3)
path('M 228 245 C 275 211 335 215 378 244 M 221 276 C 266 242 339 247 388 275 M 244 307 C 293 278 338 288 371 308','none','#ef3f66',12,'opacity=".86"')
path('M 240 237 C 279 210 334 215 367 230','none','#ffe0a0',4)
# Outer circles around nucleus mimic nuclear pores
for t in [0.18,0.62,1.05,1.62,2.05,2.57,3.1,3.55,4.09,4.61,5.18,5.76]:
    x=301+155*math.cos(t);y=276+126*math.sin(t)
    ellipse(round(x,1),round(y,1),7,7,'#5be3db','#052a5f',2)
# Golgi body upper right, rightmost arcs follow fluid paths. Each strip broad enough to trace.
golgi_paths=[
'M 553 159 C 644 115 764 163 802 223 C 815 242 791 267 770 249 C 704 190 642 183 575 209 C 551 219 522 179 553 159 Z',
'M 554 227 C 623 191 719 231 761 272 C 785 297 760 321 735 305 C 685 267 620 246 573 268 C 547 280 531 239 554 227 Z',
'M 550 292 C 610 258 692 293 719 330 C 742 363 707 377 688 353 C 664 327 609 315 571 334 C 546 348 522 308 550 292 Z',
'M 537 355 C 584 334 654 354 675 391 C 686 411 654 432 637 410 C 617 386 581 383 555 399 C 531 413 510 369 537 355 Z']
colors=['#7995ff','#936ee8','#d25bd7','#ff6bac']
for i,(d,c) in enumerate(zip(golgi_paths,colors)):
    rg('golgi-'+str(i+1),'Golgi cisterna '+str(i+1),d,90+i*18,4.8,3,'wave propagation',c,'#d4b6ff',1.5)
path('M 575 171 C 659 145 733 182 776 220 M 570 239 C 633 216 699 253 744 287 M 560 303 C 618 286 669 308 703 339','none','#ffe8ff',4,'opacity=".74"')
# Vesicle buds at Golgi tip
for i,(cx,cy,rx,ry,c) in enumerate([(858,251,27,29,'#b961f4'),(828,331,35,32,'#ff86b3'),(797,416,37,39,'#65d5f8'),(864,396,20,21,'#35bdca')]):
    rg('golgi-bud-'+str(i+1),'Secretory vesicle '+str(i+1),ep(cx,cy,rx,ry),[130,60,150,90][i],4.6,3,'flash / blink',c,'#e1fbff',2)
    ellipse(cx-7,cy-7,rx*.28,ry*.2,'#eafaff',extra='opacity=".66"')
# Mitochondrion large sweeping diagonal rectangle with black curved cristae
mito='M 213 505 C 301 432 465 430 560 474 C 675 526 686 616 622 674 C 556 736 405 691 315 635 C 260 601 183 578 177 548 C 173 528 193 515 213 505 Z'
rg('mitochondrion-main','Mitochondrion',mito,135,5.8,4,'fluid contraction / crista wave','url(#gold)','#ffce82',4)
path('M 220 520 C 305 459 435 451 532 487 C 631 524 660 594 606 645 C 554 689 428 672 334 615 C 286 585 225 567 213 549 C 206 538 211 526 220 520 Z','#b93558','#ffb739',3)
# crista ridges thick and elegant rhomboid directional path
for d in [
'M 267 494 C 231 521 245 549 299 553 C 350 556 350 578 319 605',
'M 352 470 C 306 492 299 516 361 531 C 440 548 418 577 376 630',
'M 435 470 C 384 497 381 520 449 545 C 509 566 498 596 446 660',
'M 509 492 C 465 521 464 544 520 569 C 572 591 563 628 525 670',
'M 571 520 C 530 544 546 563 589 582 C 621 596 607 623 582 650']:
    path(d,'none','#ffca60',17)
    path(d,'none','#ffe6a0',4)
path('M 223 519 C 337 439 452 470 516 483','none','#ffe6aa',5)
# Cyan peroxisome
rg('peroxisome','Peroxisome',ep(796,591,97,92),90,5.2,4,'radial iris / opening', 'url(#cyan)','#a4ffee',3)
ellipse(796,591,68,62,'#147f9f','#2de9e0',11)
path('M 748 598 C 762 558 813 544 840 575 C 858 596 839 632 813 641 C 784 644 742 631 748 598 Z','#63f3d9','#adffe4',3)
path('M 762 584 Q 795 565 826 586','none','#e0fff4',4)
# Er-like extended ribbons, lower central field
er=[
'M 116 701 C 198 642 303 680 331 738 C 361 799 302 840 250 864 C 200 886 182 923 223 961 C 254 989 221 1033 187 1001 C 112 932 124 851 217 816 C 268 797 288 768 269 737 C 244 701 176 716 146 739 Z',
'M 153 753 C 200 726 244 739 248 764 C 251 786 214 791 185 801 C 151 813 154 850 119 850 C 83 850 108 782 153 753 Z',
'M 300 850 C 362 816 383 756 343 697 C 328 673 362 649 386 676 C 438 734 425 827 358 865 C 315 893 281 916 303 946 C 331 983 299 1019 265 985 C 225 944 247 883 300 850 Z']
for i,d in enumerate(er):
    rg('reticulum-'+str(i+1),'Reticulum fold '+str(i+1),d,[15,45,120][i],4.8,3,'fluid ripple',[ '#23a9c9','#44e5c6','#4976e8'][i],'#6af0ec',2)
path('M 133 707 C 186 680 265 685 295 722 M 293 849 C 356 816 375 762 350 708','none','#b4fcf5',4)
# Large lysosome lower center, organic green.
lys='M 483 768 C 537 726 626 752 653 818 C 693 910 629 982 546 984 C 456 988 413 917 426 848 C 432 812 453 789 483 768 Z'
rg('lysosome','Lysosome',lys,52,5.4,4,'slow melting motif','url(#green)','#b6ff92',3.5)
path('M 488 792 C 529 766 591 784 616 824 C 644 872 616 941 561 952 C 496 959 450 910 461 853 C 466 828 480 808 488 792 Z','#194e75','#77e08c',9)
path('M 495 850 C 505 832 525 812 551 819 C 578 827 579 858 565 877 C 548 898 510 891 495 850 Z','#bbf17a')
ellipse(590,899,19,22,'#38c9bc')
ellipse(527,926,15,12,'#1b99ab')
ellipse(579,805,10,12,'#ffd56c')
# Purple mitochondrion on lower right elongated, smaller.
mito2='M 740 782 C 792 730 864 759 884 813 C 906 873 848 951 795 991 C 748 1027 698 1014 687 973 C 672 916 689 833 740 782 Z'
rg('mitochondrion-secondary','Mitochondrion II',mito2,155,5.1,3,'alternating expansion / rebound','url(#magenta)','#ffc1e0',3)
path('M 748 809 C 788 769 845 784 857 824 C 872 871 827 934 783 970 C 751 998 715 981 711 951 C 704 901 716 846 748 809 Z','#7b2a87','#d45bbb',3)
for d in ['M 779 799 Q 732 841 789 853 T 846 873','M 746 851 Q 704 886 763 900 T 817 918','M 719 917 Q 701 950 747 950 T 784 969']:
    path(d,'none','#ffc1d6',13)
# bottom bubbles varied sizes, fill one main circular for selecting 
for i,(cx,cy,rx,ry,c) in enumerate([(370,1071,49,44,'#d950a7'),(473,1091,30,28,'#52d9c2'),(568,1078,48,46,'#fbb943'),(643,1120,23,22,'#e976e3'),(726,1070,30,29,'#769fff'),(335,948,16,16,'#a5f3a5'),(832,691,21,20,'#f8a96f'),(115,550,26,27,'#ff5e96')]):
    rg('vesicle-'+str(i+1),'Transport vesicle '+str(i+1),ep(cx,cy,rx,ry),[0,45,90,135,60,105,15,150][i],4.6,3,'snap / flicker',c,'#a2e9f3',1.6)
    ellipse(cx-rx*.21,cy-ry*.25,rx*.32,ry*.23,'#fff6ff',extra='opacity=".68"')
# subtle colored filaments in dark space. Short only; avoid making noisy foreground
for d,c in [
('M 94 444 Q 141 477 173 471','#b252ae'),
('M 471 151 Q 508 193 514 233','#6ac8dc'),
('M 413 720 Q 446 738 458 775','#d569b2'),
('M 657 694 Q 706 718 741 699','#ed71a7'),
('M 305 1041 Q 282 1094 321 1127','#4bb9dd'),
('M 498 1031 Q 513 1026 537 1010','#6bddd4'),
('M 878 491 Q 900 520 887 544','#55accc'),
('M 614 441 Q 693 449 738 492','#75a6ed'),
('M 129 1040 Q 174 1088 227 1097','#806fdf')]:
    path(d,'none',c,3,'opacity=".67"')
put('</svg>')
svg='\n'.join(parts)
(p/'Cell-Symphony.svg').write_text(svg)
# Explicit geometry for import. Prevent overlap by separate hit masks: subtract nucleolus from nucleus using evenodd when needed.
regions[0]['path']=regions[0]['path']+' '+regions[1]['path']
regions[0]['fillRule']='evenodd'
meta=dict(title='Cell Symphony',source='Original vector artwork, inspired by cellular microscopy; artistic fiction, not a literal biological diagram',viewBox=[0,0,W,H],recommendedSheetMm=[203.2,254.0],calibrationDistanceMm=600,layerGapMm=47.625,notes=['Directions use existing engine convention: 0° right, 90° down, 180° left, 270° up. Slits perpendicular to reveal vector.','Independent motion ideas are suggested, not animated rear source frames. Use region path clipping and exact existing renderer.','Nucleus shell has a compound even-odd cutout around nucleolus; do not overlap zones.','Pitch/opening are example starting settings, not verified cutter limits.'],regions=regions)
(p/'Cell-Symphony-Regions.json').write_text(json.dumps(meta,indent=2))
