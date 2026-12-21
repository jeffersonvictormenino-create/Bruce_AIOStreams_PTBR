# Bruce AIOStreams PT-BR

Formatter em português brasileiro para personalizar o nome e a descrição dos resultados do AIOStreams.

## Arquivo

- [Bruce_AIOStreams_PTBR.json](./Bruce_AIOStreams_PTBR.json)
- [Baixar JSON direto](https://raw.githubusercontent.com/jeffersonvictormenino-create/Bruce_AIOStreams_PTBR/main/Bruce_AIOStreams_PTBR.json)

## Instalação

1. Abra a configuração de **Custom Formatter** do AIOStreams.
2. Abra o arquivo JSON deste repositório e copie o conteúdo completo.
3. Cole o conteúdo no editor do formatter e confira a prévia antes de salvar.

Documentação oficial: https://aiostreams.org/reference/custom-formatter/

## O que o formatter exibe

- Nome do addon antes do tipo de fonte e da qualidade.
- Identificação de HTTP, P2P, Usenet, YouTube e transmissões ao vivo.
- Library e Torbox (TB+) com identificação própria.
- Resolução, qualidade, HDR/Dolby Vision, codificação e edições.
- Legendas em português e indicação de faixas forçadas.
- Informações de áudio disponíveis: formatos, codecs, canais e idiomas.
- Metadados de temporadas/episódios, tamanho, bitrate, indexador, rede e seeders P2P.
- Identificação SeaDex e nome do arquivo, quando disponíveis.

## Observações

- A exibição de faixas, idiomas, codecs e legendas depende dos metadados fornecidos pelo addon, indexador ou análise de mídia.
- Sem metadados de mídia, o AIOStreams pode extrair idiomas do nome do arquivo; nesse cenário, não é possível garantir que cada idioma identificado seja uma faixa de áudio.
- O formatter não inventa informações ausentes. Campos sem dados são omitidos.
- Comentários, audiodescrição, SDH/CC, capítulos, grupo de lançamento, status e duração não são exibidos intencionalmente.

## Projeto

As alterações são publicadas diretamente na branch `main`. O JSON é validado quanto à sintaxe antes de cada atualização; a prévia real do AIOStreams deve ser conferida no editor da aplicação.
