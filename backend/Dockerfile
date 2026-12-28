FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/global.json ./
COPY backend/src/ ./src/
RUN dotnet publish src/Complaints.Api -c Release -o /publish

FROM build AS test
COPY backend/tests/ ./tests/
RUN dotnet test tests/Complaints.Tests/Complaints.Tests.csproj -c Release

FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /publish/ .
RUN install -d -m 700 -o "$APP_UID" /app/private-files /app/keys
USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Complaints.Api.dll"]
