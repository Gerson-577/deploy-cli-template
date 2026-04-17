#!/usr/bin/env node
/*
 * verify-config.js
 *
 * 对 deploy.config.js 中各场景进行"干跑"（dry-run）模拟，
 * 按照真实部署 CLI（如 deploy-cli-service / fe-deploy-cli）
 * 的处理逻辑，逐步打印每个场景会执行的关键动作，
 * 用于在不接触真实服务器的情况下验证 excludeDistPath、
 * includeDistPath、remoteRun、bakOld 等新配置项是否符合预期。
 *
 * 用法：
 *   node verify-config.js              # 模拟所有场景
 *   node verify-config.js dev prod     # 仅模拟指定的 key
 */

'use strict';

const path = require('path');

const config = require('./deploy.config.js');

const SHARED_KEYS = new Set(['privateKeyPath', 'passphrase', 'projectName']);

/**
 * 将任意输入归一化为字符串数组：
 *   undefined / null / ''  -> []
 *   'foo'                  -> ['foo']
 *   ['foo', 'bar']         -> ['foo', 'bar']
 */
function toList(value) {
	if (value === undefined || value === null || value === '') return [];
	if (Array.isArray(value)) return value.filter(Boolean);
	return [String(value)];
}

/**
 * 收集所有环境场景（排除顶层共享字段）
 */
function collectScenarios(cfg) {
	const scenarios = [];
	for (const key of Object.keys(cfg)) {
		if (SHARED_KEYS.has(key)) continue;
		const env = cfg[key];
		if (env && typeof env === 'object' && !Array.isArray(env)) {
			scenarios.push({ key, env });
		}
	}
	return scenarios;
}

/**
 * 对一个环境场景进行断言并模拟部署流程，返回 { ok, messages }。
 */
function simulateScenario(key, env) {
	const messages = [];
	const errors = [];

	function log(step, detail) {
		messages.push(`  [${step}] ${detail}`);
	}
	function assert(cond, msg) {
		if (!cond) errors.push(`  × ${msg}`);
	}

	// 基础字段校验
	assert(typeof env.name === 'string' && env.name.length > 0, 'name 必须为非空字符串');
	assert(typeof env.host === 'string', 'host 必须为字符串');
	assert(typeof env.port === 'number', 'port 必须为数字');
	assert(typeof env.username === 'string', 'username 必须为字符串');
	assert(typeof env.distPath === 'string' && env.distPath.length > 0, 'distPath 必须为非空字符串');
	assert(typeof env.webDir === 'string' && env.webDir.length > 0, 'webDir 必须为非空字符串');

	// (1) preRun —— 本地打包
	if (env.preRun) {
		log('1/6 preRun', `本地执行脚本：${env.preRun}`);
	} else {
		log('1/6 preRun', '未配置，跳过本地打包脚本');
	}

	// (2) 打包 dist -> zip，应用 excludeDistPath / includeDistPath
	const exclude = toList(env.excludeDistPath);
	const include = toList(env.includeDistPath);

	// excludeDistPath 必须为字符串或字符串数组（或未定义）
	if (env.excludeDistPath !== undefined) {
		assert(
			typeof env.excludeDistPath === 'string' || Array.isArray(env.excludeDistPath),
			'excludeDistPath 仅支持字符串或字符串数组'
		);
	}
	if (env.includeDistPath !== undefined) {
		assert(
			typeof env.includeDistPath === 'string' || Array.isArray(env.includeDistPath),
			'includeDistPath 仅支持字符串或字符串数组'
		);
	}

	// 所有 exclude / include 路径都必须位于 distPath 之下
	const distPath = env.distPath;
	for (const p of exclude) {
		assert(
			p === distPath || p.startsWith(distPath + '/') || p.startsWith(distPath + path.sep),
			`excludeDistPath 中的 "${p}" 应位于 distPath ("${distPath}") 之下`
		);
	}
	for (const p of include) {
		assert(
			p === distPath || p.startsWith(distPath + '/') || p.startsWith(distPath + path.sep),
			`includeDistPath 中的 "${p}" 应位于 distPath ("${distPath}") 之下`
		);
	}

	if (exclude.length === 0 && include.length === 0) {
		log('2/6 zip', `打包 ${distPath} 全部内容（未配置 exclude/include）`);
	} else {
		const parts = [`打包 ${distPath}`];
		if (exclude.length > 0) parts.push(`排除：${exclude.join(', ')}`);
		if (include.length > 0) parts.push(`额外包含：${include.join(', ')}`);
		log('2/6 zip', parts.join('；'));
		// include 应能"重新纳入"被 exclude 的文件：检测交集重写
		const reincluded = include.filter((inc) =>
			exclude.some((exc) => inc === exc || inc.startsWith(exc + '/'))
		);
		if (reincluded.length > 0) {
			log('2/6 zip', `include 重新纳入被 exclude 的文件：${reincluded.join(', ')}`);
		}
	}

	// (3) SSH 连接（仅模拟，不实际连接）
	log('3/6 ssh', `模拟 SSH ${env.username}@${env.host}:${env.port}`);

	// (4) remoteRun.before —— 远端部署前命令
	const before = env.remoteRun && env.remoteRun.before;
	if (before) {
		log('4/6 remoteRun.before', `远端执行：${before}`);
	} else {
		log('4/6 remoteRun.before', '未配置，跳过');
	}

	// (5) bakOld —— 远端备份
	const bak = env.bakOld || {};
	if (bak.enable === false) {
		log('5/6 bakOld', '已关闭备份（bakOld.enable = false）');
	} else {
		const num = typeof bak.num === 'number' && bak.num > 0 ? bak.num : 3;
		log('5/6 bakOld', `启用备份，保留最近 ${num} 份（bakOld.num = ${num}）`);
		// 模拟清理逻辑：假设远端已存在 num+2 份备份
		const existing = Array.from({ length: num + 2 }, (_, i) => `bak-${i + 1}`);
		const toKeep = existing.slice(-num);
		const toDelete = existing.slice(0, existing.length - num);
		log(
			'5/6 bakOld',
			`模拟清理：保留 [${toKeep.join(', ')}]，删除 [${toDelete.join(', ')}]`
		);
	}

	// 上传 / 解压 / remoteIgnorePath
	log('6/6 upload', `上传 zip 并解压到 ${env.webDir}`);
	const ignore = toList(env.remoteIgnorePath);
	if (ignore.length > 0) {
		log('6/6 upload', `远端删除时忽略：${ignore.join(', ')}`);
	}

	// (6) remoteRun.after —— 远端部署后命令
	const after = env.remoteRun && env.remoteRun.after;
	if (after) {
		log('6/6 remoteRun.after', `远端执行：${after}`);
	} else {
		log('6/6 remoteRun.after', '未配置，跳过');
	}

	// preview
	if (env.preview && env.preview.url) {
		log(
			'preview',
			`${env.preview.url}${env.preview.openInBrowser ? '（自动打开浏览器）' : ''}`
		);
	}

	return { ok: errors.length === 0, messages, errors };
}

function main() {
	const requested = process.argv.slice(2);
	const scenarios = collectScenarios(config);
	const filtered = requested.length
		? scenarios.filter((s) => requested.includes(s.key))
		: scenarios;

	if (filtered.length === 0) {
		console.error(`没有匹配到任何场景。可选场景：${scenarios.map((s) => s.key).join(', ')}`);
		process.exit(2);
	}

	let failed = 0;
	const summary = [];

	for (const { key, env } of filtered) {
		console.log(`\n=== [${key}] ${env.name || ''} ===`);
		const { ok, messages, errors } = simulateScenario(key, env);
		for (const m of messages) console.log(m);
		if (!ok) {
			failed += 1;
			for (const e of errors) console.log(e);
			summary.push(`  FAIL ${key}`);
		} else {
			summary.push(`  PASS ${key}`);
		}
	}

	console.log('\n=== Summary ===');
	for (const line of summary) console.log(line);
	console.log(`Total: ${filtered.length}, Failed: ${failed}`);

	process.exit(failed === 0 ? 0 : 1);
}

if (require.main === module) {
	main();
}

module.exports = { simulateScenario, collectScenarios, toList };
