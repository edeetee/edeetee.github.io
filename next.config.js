const BundleAnalyzerPlugin = require('webpack-bundle-analyzer').BundleAnalyzerPlugin;
const createMdx = require('@next/mdx');

const nextConfig = {
  webpack: (config) => {
    config.module.rules.push({
      test: /\.(glsl|vs|fs|vert|frag)$/,
      exclude: /node_modules/,
      use: [
        'raw-loader',
        'glslify-loader'
      ]
    })

    config.module.rules.push({
      test: /\.(pdf)$/,
      type: "asset/resource",
    })

    return config
  },
  output: 'export',

  // Responsive images for a static export: next/image renders the srcset, and
  // `next-image-export-optimizer` (run after `next build`, see package.json)
  // generates every width it referenced as webp.
  images: {
    loader: "custom",
    // trimmed: the content column is 1000px wide at most, so 1920 is the
    // largest variant that can ever be picked, and 1440 covers 2x displays
    imageSizes: [96, 128, 256, 384],
    deviceSizes: [640, 828, 1080, 1440, 1920],
  },
  transpilePackages: ["next-image-export-optimizer"],
  env: {
    nextImageExportOptimizer_imageFolderPath: "public/images",
    nextImageExportOptimizer_exportFolderPath: "out",
    nextImageExportOptimizer_quality: "75",
    nextImageExportOptimizer_storePicturesInWEBP: "true",
    nextImageExportOptimizer_exportFolderName: "nextImageExportOptimizer",

    // no 10px placeholders: the images sit on a black field and a solid
    // background colour costs nothing, while the extra files and inline
    // background URLs cost a request each
    nextImageExportOptimizer_generateAndUseBlurImages: "false",

    nextImageExportOptimizer_remoteImageCacheTTL: "0",
  },
}

const withMDX = require('@next/mdx')({
  extension: /\.mdx?$/,
  options: {
    // You can add MDX options here
  }
});

module.exports = withMDX({
  pageExtensions: ['js', 'jsx', 'ts', 'tsx', 'md', 'mdx'],
  ...nextConfig,
});
