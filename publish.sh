#!/usr/bin/env bash
# Загрузка проекта на GitHub с личным токеном доступа.
#
# Использование:
#   ./publish.sh <логин-github> <имя-репозитория> <токен>
#
# Пример:
#   ./publish.py akimova-yana mame-s-lyubovyu ghp_xxxxxxxxxxxx
#
# Перед запуском создайте репозиторий на https://github.com/new
# и токен на https://github.com/settings/tokens?type=beta
# (Fine-grained token, только для одного репозитория, право Contents: Read and write).

set -euo pipefail

LOGIN="${1:?Укажите логин GitHub первым аргументом}"
REPO="${2:?Укажите имя репозитория вторым аргументом}"
TOKEN="${3:?Укажите токен третьим аргументом}"

if ! git rev-parse --verify HEAD >/dev/null 2>&1; then
  echo "Коммит не найден. Сначала выполните: git add . && git commit -m \"...\""
  exit 1
fi

git remote remove origin 2>/dev/null || true
git remote add origin "https://x-access-token:${TOKEN}@github.com/${LOGIN}/${REPO}.git"
git push -u origin main

echo
echo "Готово. Сайт соберётся автоматически: ${LOGIN}/${REPO} → Actions."
echo "Не забудьте включить публикацию: Settings → Pages → Source → GitHub Actions."
echo "Адрес сайта: https://${LOGIN}.github.io/${REPO}/"
echo
echo "Рекомендуется сразу отозвать токен: https://github.com/settings/tokens"
