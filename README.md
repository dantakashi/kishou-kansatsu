# 気象の観察ツール

中学校2年の気象の単元で使う、実データの観察道具です。ブラウザで開くだけで動きます。

https://dantakashi.github.io/kishou-kansatsu/

- 前線の断面 … 地図に線を引いて、大気をたてに切る
- 定点観測 … 計器を読んで記録し、自分の観測と並べる
- 雲のできる高さ … その日の空気を持ち上げて、雲ができる高さをさがす
- 雲の動き … ひまわりの画像で、雲の向きと速さをはかる

断面の色・矢印・等圧線・雨のぼうは、観測ではなく計算の値です。使い方と限界は「先生用」のページにあります。

## データの出どころ

- 地上の観測・気球の観測・ひまわり: [気象庁](https://www.data.jma.go.jp/stats/etrn/index.php)のデータを加工して作成（用意した事例の雲画像は [NOAA Open Data](https://registry.opendata.aws/noaa-himawari/) から取得）
- 用意した事例の上空の値: ERA5, Copernicus Climate Change Service (C3S), CC BY 4.0. Contains modified Copernicus Climate Change Service information. Neither the European Commission nor ECMWF is responsible for any use that may be made of it.
- 好きな日の上空の値: NOAA GFS. [Weather data by Open-Meteo.com](https://open-meteo.com/)（CC BY 4.0）
- 海岸線: Made with Natural Earth

気象庁の公式のページではありません。
