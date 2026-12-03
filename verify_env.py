import os
import sys
sys.path.insert(0, r'C:\Users\navya\Downloads\Veridex-main\Veridex-main')
from app.core.config import get_settings
s = get_settings()
lines = []
lines.append('API_AUTH_ENABLED: ' + str(s.api_auth_enabled))
lines.append('CORS_ENABLED: ' + str(s.cors_enabled))
lines.append('DENSE_EMBEDDING_PROVIDER: ' + s.dense_embedding_provider)
lines.append('LOG_LEVEL: ' + s.log_level)
lines.append('OBSERVABILITY_ENABLED: ' + str(s.observability_enabled))
lines.append('TRUSTED_HOSTS: ' + str(s.trusted_hosts))
lines.append('CORS_ALLOWED_ORIGINS: ' + str(s.cors_allowed_origins))
lines.append('API_AUTH_HEADER_NAME: ' + s.api_auth_header_name)
lines.append('API_AUTH_PROTECT_SEARCH: ' + str(s.api_auth_protect_search))
lines.append('QDRANT_URL: ' + s.qdrant_url)
lines.append('DENSE_EMBEDDING_DIMENSIONS: ' + str(s.dense_embedding_dimensions))
lines.append('GENERATION_PROVIDER: ' + s.generation_provider)
lines.append('GROUNDED_ANSWER_RATE_LIMIT_ENABLED: ' + str(s.grounded_answer_rate_limit_enabled))
lines.append('CONTEXT_INCLUDE_METADATA_HEADERS: ' + str(s.context_include_metadata_headers))
lines.append('')
lines.append('All settings loaded from .env successfully!')
with open(r'C:\Users\navya\Downloads\Veridex-main\Veridex-main\output.txt', 'w') as f:
    f.write('\n'.join(lines))
print('Written to output.txt')