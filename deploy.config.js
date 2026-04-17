// 可另增加 deploy.config.extend.js 文件，deploy.config.extend.js 会覆盖当前文件内容
//
// 本文件在基础 dev / prod 两个环境之外，新增了若干用于验证新配置项的测试场景：
//   - excludeOnlyArray / excludeOnlyString —— 仅测试 excludeDistPath
//   - includeOnly                          —— 仅测试 includeDistPath
//   - excludeInclude                       —— 同时测试 excludeDistPath + includeDistPath
//   - remoteRunOnly                        —— 仅测试 remoteRun.before / remoteRun.after
//   - bakOldDisabled                       —— 测试 bakOld.enable = false（关闭备份）
//   - bakOldCustomNum                      —— 测试 bakOld.num 自定义备份数量
//
// 可通过根目录下的 verify-config.js 对每个场景进行"干跑"（dry-run）模拟，
// 输出每个场景在真实部署过程中会执行的关键动作，以验证配置是否符合预期：
//   node verify-config.js          # 模拟所有场景
//   node verify-config.js dev      # 仅模拟指定场景
module.exports = {
	privateKeyPath: 'C:/ssh/id_rsa', // 本地私钥地址，位置一般在C:/Users/xxx/.ssh/id_rsa，建议使用 privateKeyPath，比直接提供 password 更安全
	passphrase: '', // 本地私钥密码，非必填，有私钥则配置
	projectName: 'deploy-cli-template-demo', // 项目名称
	dev: {
		// 测试环境
		name: '测试环境',
		preRun: 'npm run build:dev', // 部署前需要执行的脚本，可为空
		host: '192.168.1.10', // 测试服务器地址
		port: 22, // ssh port，一般默认22
		username: 'deploy', // 登录服务器用户名
		password: '', // 登录服务器密码
		distPath: 'dist', // 本地打包dist目录
		excludeDistPath: ['dist/amis-editor', 'dist/static/amis'], // 排除打包文件，可填数组或字符串
		includeDistPath: ['dist/index.js'], // 包含打包文件，可填数组或字符串
		webDir: '/var/www/html/dev/app', // // 测试环境服务器地址
		remoteIgnorePath: '', // 远程服务器忽略删除文件或文件夹，可填数组或字符串
		// 远程执行命令
		remoteRun: {
			// 部署前执行命令
			before: 'echo "dev: before deploy" >> /var/log/deploy.log',
			// 部署后执行命令
			after: 'nginx -s reload',
		},
		// 备份
		bakOld: {
			// 备份个数，不填默认 3 个
			num: 3,
			// 是否备份，默认启用备份
			enable: true,
		}, // 部署预览
		preview: {
			url: 'https://dev.example.com', // 部署后检查部署效果，查看的网页地址
			openInBrowser: false, // 部署完成后是否自动打开部署的网页地址
		},
	},
	prod: {
		// 线上环境
		name: '线上环境',
		preRun: 'npm run build', // 部署前需要执行的脚本，可为空
		host: '10.0.0.20', // 线上服务器地址
		port: 22, // ssh port，一般默认22
		username: 'deploy', // 登录服务器用户名
		password: '', // 登录服务器密码
		distPath: 'dist', // 本地打包dist目录
		excludeDistPath: 'dist/source-maps', // 字符串形式排除
		includeDistPath: ['dist/robots.txt', 'dist/sitemap.xml'],
		webDir: '/var/www/html/prod/app', // // 线上环境服务器地址
		remoteIgnorePath: 'uploads', // 远程服务器忽略删除文件或文件夹，可填数组或字符串
		// 远程执行命令
		remoteRun: {
			// 部署前执行命令
			before: 'systemctl stop app.service',
			// 部署后执行命令
			after: 'systemctl start app.service && nginx -s reload',
		},
		// 备份
		bakOld: {
			// 备份个数，不填默认 3 个
			num: 5,
			// 是否备份，默认启用备份
			enable: true,
		}, // 部署预览
		preview: {
			url: 'https://www.example.com', // 部署后检查部署效果，查看的网页地址
			openInBrowser: true, // 部署完成后是否自动打开部署的网页地址
		},
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：excludeDistPath（数组形式）
	// 预期：打包 dist 时排除 dist/amis-editor 与 dist/static/amis 两个目录
	// ---------------------------------------------------------------------
	excludeOnlyArray: {
		name: 'excludeDistPath 场景（数组）',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		excludeDistPath: ['dist/amis-editor', 'dist/static/amis'],
		webDir: '/var/www/html/test/exclude-array',
		remoteRun: { before: '', after: '' },
		bakOld: { num: 3, enable: true },
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：excludeDistPath（字符串形式）
	// 预期：打包 dist 时排除 dist/source-maps 一个目录（配置应兼容字符串）
	// ---------------------------------------------------------------------
	excludeOnlyString: {
		name: 'excludeDistPath 场景（字符串）',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		excludeDistPath: 'dist/source-maps',
		webDir: '/var/www/html/test/exclude-string',
		remoteRun: { before: '', after: '' },
		bakOld: { num: 3, enable: true },
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：includeDistPath
	// 预期：仅将 includeDistPath 指定的文件纳入打包结果，验证字符串/数组兼容
	// ---------------------------------------------------------------------
	includeOnly: {
		name: 'includeDistPath 场景',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		includeDistPath: ['dist/index.js', 'dist/meta.json'],
		webDir: '/var/www/html/test/include-only',
		remoteRun: { before: '', after: '' },
		bakOld: { num: 3, enable: true },
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：excludeDistPath + includeDistPath 组合
	// 预期：先按 excludeDistPath 排除，再按 includeDistPath 重新纳入被排除中的特定文件
	// ---------------------------------------------------------------------
	excludeInclude: {
		name: 'excludeDistPath + includeDistPath 组合场景',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		excludeDistPath: ['dist/amis-editor', 'dist/static/amis'],
		// 在排除目录内显式指定一个需要保留的文件，验证 include 的"重新纳入"能力
		includeDistPath: ['dist/amis-editor/README.md'],
		webDir: '/var/www/html/test/exclude-include',
		remoteRun: { before: '', after: '' },
		bakOld: { num: 3, enable: true },
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：remoteRun 远程执行命令
	// 预期：部署前/部署后分别执行指定命令；空字符串视为跳过
	// ---------------------------------------------------------------------
	remoteRunOnly: {
		name: 'remoteRun 场景',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		webDir: '/var/www/html/test/remote-run',
		remoteRun: {
			before: 'mkdir -p /var/www/html/test/remote-run && echo "before" > /tmp/remote-before.log',
			after: 'nginx -t && nginx -s reload',
		},
		bakOld: { num: 3, enable: true },
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：bakOld.enable = false（关闭备份）
	// 预期：部署过程中跳过备份步骤
	// ---------------------------------------------------------------------
	bakOldDisabled: {
		name: 'bakOld 关闭场景',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		webDir: '/var/www/html/test/bak-disabled',
		remoteRun: { before: '', after: '' },
		bakOld: {
			enable: false,
		},
		preview: { url: '', openInBrowser: false },
	},

	// ---------------------------------------------------------------------
	// 新配置项测试场景：bakOld.num 自定义备份数量
	// 预期：保留最近 5 份备份，超出的历史备份应被清理
	// ---------------------------------------------------------------------
	bakOldCustomNum: {
		name: 'bakOld 自定义备份数量场景',
		preRun: '',
		host: '127.0.0.1',
		port: 22,
		username: 'deploy',
		password: '',
		distPath: 'dist',
		webDir: '/var/www/html/test/bak-custom',
		remoteRun: { before: '', after: '' },
		bakOld: {
			num: 5,
			enable: true,
		},
		preview: { url: '', openInBrowser: false },
	},
};
