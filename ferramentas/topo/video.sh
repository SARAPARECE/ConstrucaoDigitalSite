#!/bin/sh
# Junta as 141 imagens (PASTA/000.png ... 140.png) nos dois vídeos do topo do site.
# Uso: sh ferramentas/topo/video.sh PASTA   (precisa do ffmpeg)
set -e
P=$1
D=$(dirname "$0")/../../assets/video
COR="-pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709"
# Computador: uma imagem-chave a cada 4, para o rato poder andar para trás sem prender
ffmpeg -y -loglevel error -framerate 24 -i "$P/%03d.png" \
  -vf "scale=out_color_matrix=bt709" -c:v libx264 -preset slow -tune fastdecode -crf 25 -g 4 -bf 0 $COR -an \
  -movflags +faststart "$D/topo.mp4"
# Telemóvel: só a zona do edifício, ida e volta
ffmpeg -y -loglevel error -framerate 24 -i "$P/%03d.png" \
  -filter_complex "crop=1000:872:920:0,split[a][b];[b]reverse,trim=start_frame=1:end_frame=140,setpts=PTS-STARTPTS[r];[a][r]concat=n=2:v=1,scale=out_color_matrix=bt709" \
  -c:v libx264 -preset slow -crf 25 $COR -an -movflags +faststart "$D/topo-telemovel.mp4"
