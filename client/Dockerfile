FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy all source files
COPY . .

# Expose Next.js port
EXPOSE 3000

# Start client in dev mode with hot reload
CMD ["npm", "run", "dev"]
